package app.selaras.video

import android.content.Context
import android.graphics.BitmapFactory
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLExt
import android.opengl.GLES20
import android.opengl.GLUtils
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

class FilmShot : Record {
  @Field val photo: String = ""
  @Field val mask: String = ""
  @Field val far: String = ""
}

class FilmOptions : Record {
  @Field val width: Int = 1080
  @Field val height: Int = 1920
  @Field val grid: List<Int> = listOf(1, 1)
  @Field val fps: Int = 30
  @Field val colors: List<Double> = emptyList()
  @Field val vertex: String = ""
  @Field val fragment: String = ""
  @Field val shots: List<FilmShot> = emptyList()
}

/** Menggambar tiap bingkai dengan OpenGL langsung ke penyandi H.264. */
class Film(private val context: Context, private val o: FilmOptions, frames: ByteArray, private val onProgress: (Double) -> Unit) {
  @Volatile var cancelled = false

  private val values = ByteBuffer.wrap(frames).order(ByteOrder.nativeOrder()).asFloatBuffer().let { b -> FloatArray(b.remaining()).also { b.get(it) } }
  private val count = values.size / STEP
  private val info = MediaCodec.BufferInfo()
  private var track = -1
  private var written = 0

  fun run(): File {
    val output = File(context.cacheDir, "selaras-${System.currentTimeMillis()}.mp4")
    val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, o.width, o.height).apply {
      setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
      setInteger(MediaFormat.KEY_BIT_RATE, 12_000_000)
      setInteger(MediaFormat.KEY_FRAME_RATE, o.fps)
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
      setInteger(MediaFormat.KEY_COLOR_STANDARD, MediaFormat.COLOR_STANDARD_BT709)
      setInteger(MediaFormat.KEY_COLOR_RANGE, MediaFormat.COLOR_RANGE_LIMITED)
      setInteger(MediaFormat.KEY_COLOR_TRANSFER, MediaFormat.COLOR_TRANSFER_SDR_VIDEO)
    }
    val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    var muxer: MediaMuxer? = null
    var done = false
    val display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
    var egl = EGL14.EGL_NO_CONTEXT
    var window = EGL14.EGL_NO_SURFACE
    try {
      codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
      val input = codec.createInputSurface()
      codec.start()
      val out = MediaMuxer(output.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4).also { muxer = it }

      EGL14.eglInitialize(display, IntArray(1), 0, IntArray(1), 0)
      val configs = arrayOfNulls<EGLConfig>(1)
      EGL14.eglChooseConfig(display, intArrayOf(
        EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8,
        EGL14.EGL_BLUE_SIZE, 8, EGLExt.EGL_RECORDABLE_ANDROID, 1, EGL14.EGL_NONE,
      ), 0, configs, 0, 1, IntArray(1), 0)
      egl = EGL14.eglCreateContext(display, configs[0], EGL14.EGL_NO_CONTEXT, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0)
      window = EGL14.eglCreateWindowSurface(display, configs[0], input, intArrayOf(EGL14.EGL_NONE), 0)
      check(EGL14.eglMakeCurrent(display, window, window, egl)) { "EGL ${EGL14.eglGetError()}" }

      val program = prepare()
      val at = IntArray(3) { GLES20.glGetUniformLocation(program, "u$it") }
      var loaded = -1
      for (i in 0 until count) {
        if (cancelled) throw InterruptedException("Dibatalkan")
        val shot = values[i * STEP].toInt()
        if (shot != loaded) { load(o.shots[shot]); loaded = shot }
        for (k in 0..2) GLES20.glUniform4fv(at[k], 1, values, i * STEP + k * 4)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
        EGLExt.eglPresentationTimeANDROID(display, window, i * 1_000_000_000L / o.fps)
        check(EGL14.eglSwapBuffers(display, window)) { "EGL ${EGL14.eglGetError()}" }
        drain(codec, out, false)
        if (i % 10 == 0) onProgress(i / count.toDouble())
      }
      drain(codec, out, true)
      out.stop()
      done = true
      return output
    } finally {
      EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
      if (window != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(display, window)
      if (egl != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(display, egl)
      runCatching { codec.stop() }
      codec.release()
      runCatching { muxer?.release() }
      if (!done) output.delete()
    }
  }

  private fun drain(codec: MediaCodec, out: MediaMuxer, end: Boolean) {
    if (end) codec.signalEndOfInputStream()
    var idle = 0
    while (true) {
      val i = codec.dequeueOutputBuffer(info, if (end) 10_000 else 0)
      if (i == MediaCodec.INFO_TRY_AGAIN_LATER) {
        if (!end) return
        if (cancelled) throw InterruptedException("Dibatalkan")
        check(++idle < 3000) { "penyandi berhenti menjawab" }
      } else if (i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
        track = out.addTrack(codec.outputFormat)
        out.start()
      } else if (i >= 0) {
        idle = 0
        val data = codec.getOutputBuffer(i)
        if (data != null && info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
          out.writeSampleData(track, data, info)
          written++
        }
        codec.releaseOutputBuffer(i, false)
        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
      }
    }
  }

  private fun prepare(): Int {
    fun shader(type: Int, code: String) = GLES20.glCreateShader(type).also {
      GLES20.glShaderSource(it, code); GLES20.glCompileShader(it)
      val ok = IntArray(1); GLES20.glGetShaderiv(it, GLES20.GL_COMPILE_STATUS, ok, 0)
      check(ok[0] != 0) { GLES20.glGetShaderInfoLog(it) }
    }
    val program = GLES20.glCreateProgram()
    GLES20.glAttachShader(program, shader(GLES20.GL_VERTEX_SHADER, o.vertex))
    GLES20.glAttachShader(program, shader(GLES20.GL_FRAGMENT_SHADER, o.fragment))
    GLES20.glLinkProgram(program)
    GLES20.glUseProgram(program)
    GLES20.glViewport(0, 0, o.width, o.height)
    val quad = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer().apply { put(floatArrayOf(0f, 0f, 1f, 0f, 0f, 1f, 1f, 1f)); position(0) }
    val buffer = IntArray(1)
    GLES20.glGenBuffers(1, buffer, 0)
    GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, buffer[0])
    GLES20.glBufferData(GLES20.GL_ARRAY_BUFFER, 32, quad, GLES20.GL_STATIC_DRAW)
    val position = GLES20.glGetAttribLocation(program, "at")
    GLES20.glEnableVertexAttribArray(position)
    GLES20.glVertexAttribPointer(position, 2, GLES20.GL_FLOAT, false, 0, 0)
    fun at(name: String) = GLES20.glGetUniformLocation(program, name)
    val c = o.colors.map { it.toFloat() }
    GLES20.glUniform3f(at("cream"), c[0], c[1], c[2])
    GLES20.glUniform3f(at("flat_"), c[3], c[4], c[5])
    GLES20.glUniform2f(at("size"), o.width.toFloat(), o.height.toFloat())
    GLES20.glUniform2f(at("grid"), o.grid[0].toFloat(), o.grid[1].toFloat())
    val textures = IntArray(3)
    GLES20.glGenTextures(3, textures, 0)
    for ((i, name) in listOf("photo", "mask", "far").withIndex()) {
      val filter = if (i == 2) GLES20.GL_NEAREST else GLES20.GL_LINEAR
      GLES20.glUniform1i(at(name), i)
      GLES20.glActiveTexture(GLES20.GL_TEXTURE0 + i)
      GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures[i])
      GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, filter)
      GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, filter)
      GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
      GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
    }
    return program
  }

  /** Satu bingkai hanya memakai satu foto, jadi cukup satu foto di memori. */
  private fun load(shot: FilmShot) {
    val photo = checkNotNull(BitmapFactory.decodeFile(Uri.parse(shot.photo).path)) { "foto tidak terbaca" }
    GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
    GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, photo, 0)
    photo.recycle()
    for ((i, uri) in listOf(shot.mask, shot.far).withIndex()) {
      GLES20.glActiveTexture(GLES20.GL_TEXTURE1 + i)
      GLES20.glTexImage2D(
        GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, o.grid[0], o.grid[1], 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE,
        ByteBuffer.wrap(File(checkNotNull(Uri.parse(uri).path)).readBytes()),
      )
    }
  }

  companion object { const val STEP = 12 }
}
