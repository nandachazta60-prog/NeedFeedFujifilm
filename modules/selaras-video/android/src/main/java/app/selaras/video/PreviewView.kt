package app.selaras.video

import android.content.Context
import android.graphics.SurfaceTexture
import android.media.MediaPlayer
import android.net.Uri
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLDisplay
import android.opengl.EGLSurface
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import android.view.Surface
import android.view.TextureView
import android.view.View
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Pratinjau video dengan tabel warna yang sama seperti ekspor. Semua kerja video dan GL ada di satu thread. */
class PreviewView(context: Context, appContext: AppContext) : ExpoView(context, appContext), TextureView.SurfaceTextureListener {
  private val onTime by EventDispatcher()
  private val texture = TextureView(context)
  private val thread = HandlerThread("selaras-preview").apply { start() }
  private val gl = Handler(thread.looper)
  private val renderer = Renderer(context, gl) { t -> post { onTime(mapOf("t" to t)) } }

  init {
    texture.surfaceTextureListener = this
    addView(texture)
  }

  fun source(uri: String) = run { it.source = uri }
  fun paused(value: Boolean) = run { it.paused = value }
  fun muted(value: Boolean) = run { it.muted = value }
  fun range(start: Double, end: Double) = run { it.start = (start * 1000).toInt(); it.end = (end * 1000).toInt() }
  fun crop(value: FloatArray) = run { it.crop = value }
  fun lut(value: ByteArray) = run { it.setLut(value) }
  fun seek(seconds: Double) = run { it.seek((seconds * 1000).toInt()) }

  private fun run(change: (Renderer) -> Unit) {
    gl.post { safely { change(renderer); renderer.sync() } }
  }

  fun release() {
    gl.post { safely { renderer.detach() }; thread.quitSafely() }
  }

  /** Pratinjau yang gagal tidak boleh menutup aplikasi. */
  private fun safely(work: () -> Unit) {
    try { work() } catch (e: Exception) { Log.w("SelarasVideo", "Pratinjau gagal", e) }
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) = texture.layout(0, 0, r - l, b - t)

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    run { it.visible = visibility == View.VISIBLE }
  }

  override fun onSurfaceTextureAvailable(s: SurfaceTexture, w: Int, h: Int) {
    gl.post { safely { renderer.attach(s, w, h) } }
  }
  override fun onSurfaceTextureSizeChanged(s: SurfaceTexture, w: Int, h: Int) = run { it.width = w; it.height = h }
  override fun onSurfaceTextureUpdated(s: SurfaceTexture) = Unit
  override fun onSurfaceTextureDestroyed(s: SurfaceTexture): Boolean {
    if (!gl.post { safely { renderer.detach() }; s.release() }) s.release()
    return false
  }
}

private class Renderer(val context: Context, val handler: Handler, val onTime: (Double) -> Unit) {
  var source = ""
  var paused = true
  var muted = false
  var visible = true
  var start = 0
  var end = Int.MAX_VALUE
  var crop = floatArrayOf(0f, 0f, 1f, 1f)
  var width = 0
  var height = 0

  private var lut: ByteArray? = null
  private var lutDirty = false
  private var player: MediaPlayer? = null
  private var ready = false
  private var playing = false
  private var seeking = false
  private var wanted: Int? = null
  private var hasFrame = false

  private var display: EGLDisplay = EGL14.EGL_NO_DISPLAY
  private var egl: EGLContext = EGL14.EGL_NO_CONTEXT
  private var window: EGLSurface = EGL14.EGL_NO_SURFACE
  private var program = 0
  private val textures = IntArray(2)
  private var frames: SurfaceTexture? = null
  private var surface: Surface? = null
  private val transform = FloatArray(16)
  private val quad = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer()
    .apply { put(floatArrayOf(0f, 0f, 1f, 0f, 0f, 1f, 1f, 1f)); position(0) }

  fun setLut(value: ByteArray) { lut = value; lutDirty = true }

  fun attach(target: SurfaceTexture, w: Int, h: Int) {
    width = w; height = h
    display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
    EGL14.eglInitialize(display, IntArray(1), 0, IntArray(1), 0)
    val configs = arrayOfNulls<EGLConfig>(1)
    EGL14.eglChooseConfig(display, intArrayOf(
      EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8,
      EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8, EGL14.EGL_NONE,
    ), 0, configs, 0, 1, IntArray(1), 0)
    egl = EGL14.eglCreateContext(display, configs[0], EGL14.EGL_NO_CONTEXT, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0)
    window = EGL14.eglCreateWindowSurface(display, configs[0], target, intArrayOf(EGL14.EGL_NONE), 0)
    check(EGL14.eglMakeCurrent(display, window, window, egl)) { "EGL ${EGL14.eglGetError()}" }
    program = link()
    GLES20.glGenTextures(2, textures, 0)
    for ((i, kind) in intArrayOf(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_2D).withIndex()) {
      GLES20.glActiveTexture(GLES20.GL_TEXTURE0 + i)
      GLES20.glBindTexture(kind, textures[i])
      GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
      GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
      GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
      GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
    }
    lutDirty = lut != null
    frames = SurfaceTexture(textures[0]).also { f ->
      f.setOnFrameAvailableListener({
        if (frames !== f) return@setOnFrameAvailableListener
        // Gambar baru masuk ke slot tekstur yang sedang aktif, jadi pastikan bukan slot tabel warna.
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        f.updateTexImage(); f.getTransformMatrix(transform); hasFrame = true
        draw()
      }, handler)
      surface = Surface(f)
    }
    if (wanted == null) wanted = start
    sync()
  }

  fun detach() {
    handler.removeCallbacks(tick)
    player?.release(); player = null
    ready = false; playing = false; seeking = false; hasFrame = false
    surface?.release(); surface = null
    frames?.release(); frames = null
    if (display != EGL14.EGL_NO_DISPLAY) {
      EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
      if (window != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(display, window)
      if (egl != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(display, egl)
    }
    display = EGL14.EGL_NO_DISPLAY; window = EGL14.EGL_NO_SURFACE; egl = EGL14.EGL_NO_CONTEXT
  }

  /** Samakan pemutar dengan keadaan yang diminta. */
  fun sync() {
    val out = surface ?: return
    if (player == null && source.isNotEmpty()) open(out)
    val p = player
    if (p != null && ready) {
      p.setVolume(if (muted) 0f else 1f, if (muted) 0f else 1f)
      flushSeek()
      val play = !paused && visible
      if (play != playing) {
        playing = play
        handler.removeCallbacks(tick)
        if (play) { p.start(); handler.post(tick) } else p.pause()
      }
    }
    draw()
  }

  private fun open(out: Surface) {
    player = MediaPlayer().apply {
      setSurface(out)
      setOnPreparedListener {
        // Sebelum pernah diputar, seekTo tidak menggambar apa pun. Putar sekejap tanpa suara, lalu jeda.
        it.setVolume(0f, 0f); it.start(); it.pause()
        ready = true; sync()
      }
      setOnSeekCompleteListener { seeking = false; flushSeek() }
      setOnCompletionListener { if (playing) { seek(start); it.start() } }
      setOnErrorListener { _, what, extra -> Log.w("SelarasVideo", "Pemutar gagal: $what $extra"); ready = false; true }
      setDataSource(context, Uri.parse(source))
      prepareAsync()
    }
  }

  fun seek(ms: Int) { wanted = ms; if (ready) flushSeek() }

  /** Saat strip digeser cepat, hanya posisi terakhir yang dikejar. */
  private fun flushSeek() {
    val p = player ?: return
    val to = wanted ?: return
    if (!ready || seeking) return
    wanted = null; seeking = true
    if (Build.VERSION.SDK_INT >= 26) p.seekTo(to.toLong(), MediaPlayer.SEEK_CLOSEST) else p.seekTo(to)
  }

  private val tick = object : Runnable {
    override fun run() {
      val p = player ?: return
      if (!ready || !playing) return
      if (!seeking) {
        val now = p.currentPosition
        if (now >= end || now < start - 300) seek(start) else onTime(now / 1000.0)
      }
      handler.postDelayed(this, 100)
    }
  }

  private fun draw() {
    if (!hasFrame || window == EGL14.EGL_NO_SURFACE) return
    val table = lut
    if (lutDirty && table != null) {
      GLES20.glActiveTexture(GLES20.GL_TEXTURE1)
      GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, SIZE, SIZE * SIZE, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, ByteBuffer.wrap(table))
      lutDirty = false
    }
    GLES20.glActiveTexture(GLES20.GL_TEXTURE1)
    GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures[1])
    GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
    GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textures[0])
    GLES20.glViewport(0, 0, width, height)
    GLES20.glUseProgram(program)
    fun at(name: String) = GLES20.glGetUniformLocation(program, name)
    GLES20.glUniformMatrix4fv(at("turn"), 1, false, transform, 0)
    GLES20.glUniform4f(at("crop"), crop[0], crop[1], crop[2], crop[3])
    GLES20.glUniform1i(at("video"), 0)
    GLES20.glUniform1i(at("lut"), 1)
    GLES20.glUniform1f(at("colored"), if (table == null) 0f else 1f)
    val position = GLES20.glGetAttribLocation(program, "at")
    GLES20.glEnableVertexAttribArray(position)
    GLES20.glVertexAttribPointer(position, 2, GLES20.GL_FLOAT, false, 0, quad)
    GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
    EGL14.eglSwapBuffers(display, window)
  }

  private fun link(): Int {
    fun shader(type: Int, code: String) = GLES20.glCreateShader(type).also {
      GLES20.glShaderSource(it, code); GLES20.glCompileShader(it)
      val ok = IntArray(1); GLES20.glGetShaderiv(it, GLES20.GL_COMPILE_STATUS, ok, 0)
      check(ok[0] != 0) { GLES20.glGetShaderInfoLog(it) }
    }
    return GLES20.glCreateProgram().also {
      GLES20.glAttachShader(it, shader(GLES20.GL_VERTEX_SHADER, VERTEX))
      GLES20.glAttachShader(it, shader(GLES20.GL_FRAGMENT_SHADER, FRAGMENT))
      GLES20.glLinkProgram(it)
    }
  }

  companion object {
    const val SIZE = 33
    // `at` dihitung dari kiri atas, matriks video dihitung dari kiri bawah.
    const val VERTEX = """
attribute vec2 at; uniform mat4 turn; uniform vec4 crop; varying vec2 uv;
void main() {
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
  vec2 p = crop.xy + at * crop.zw;
  uv = (turn * vec4(p.x, 1.0 - p.y, 0.0, 1.0)).xy;
}"""
    const val FRAGMENT = """
#extension GL_OES_EGL_image_external : require
precision highp float;
varying vec2 uv; uniform samplerExternalOES video; uniform sampler2D lut; uniform float colored;
vec3 slab(vec3 c, float b) {
  return texture2D(lut, vec2((c.r * 32.0 + 0.5) / 33.0, (b * 33.0 + c.g * 32.0 + 0.5) / 1089.0)).rgb;
}
void main() {
  vec3 c = clamp(texture2D(video, uv).rgb, 0.0, 1.0);
  float b = c.b * 32.0;
  float low = min(floor(b), 31.0);
  gl_FragColor = vec4(mix(c, mix(slab(c, low), slab(c, low + 1.0), b - low), colored), 1.0);
}"""
  }
}
