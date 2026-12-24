@file:androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)

package app.selaras.video

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.Crop
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.effect.SingleColorLut
import androidx.media3.effect.TextureOverlay
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import com.google.common.collect.ImmutableList
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.ByteArrayOutputStream
import java.io.File

class ExportOptions : Record {
  @Field val uri: String = ""
  @Field val start: Double = 0.0
  @Field val end: Double = 0.0
  @Field val muted: Boolean = false
  /** Bagian gambar yang dipakai, 0..1 dari kiri atas: x, y, lebar, tinggi. */
  @Field val crop: List<Double> = listOf(0.0, 0.0, 1.0, 1.0)
  /** PNG transparan 1080x1920 berisi teks dan vignette. */
  @Field val overlay: String = ""
  @Field val width: Int = 1080
  @Field val height: Int = 1920
  /** Bit per detik untuk gambar, 0 berarti pilihan perangkat. */
  @Field val bitrate: Int = 0
}

class SelarasVideoModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val main = Handler(Looper.getMainLooper())
  private var active: Transformer? = null
  private var film: Film? = null
  private var matte: Matte? = null

  override fun definition() = ModuleDefinition {
    Name("SelarasVideo")
    Events("onProgress")

    AsyncFunction("info") { uri: String ->
      withRetriever(uri) { r ->
        fun number(key: Int) = r.extractMetadata(key)?.toIntOrNull() ?: 0
        val rotation = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)
        val w = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
        val h = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
        val turned = rotation % 180 != 0
        mapOf(
          "width" to if (turned) h else w,
          "height" to if (turned) w else h,
          "duration" to number(MediaMetadataRetriever.METADATA_KEY_DURATION) / 1000.0,
        )
      }
    }

    AsyncFunction("frame") { uri: String, seconds: Double, maxEdge: Int ->
      withRetriever(uri) { r ->
        val at = (seconds * 1_000_000).toLong()
        val full = r.getFrameAtTime(at, MediaMetadataRetriever.OPTION_CLOSEST)
          ?: r.getFrameAtTime(at)
          ?: throw CodedException("Gambar dari video tidak bisa dibaca")
        val k = maxEdge.toDouble() / maxOf(full.width, full.height)
        val image = if (k < 1) {
          Bitmap.createScaledBitmap(full, (full.width * k).toInt(), (full.height * k).toInt(), true)
        } else full
        val out = ByteArrayOutputStream()
        image.compress(Bitmap.CompressFormat.JPEG, 92, out)
        Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
      }
    }

    AsyncFunction("export") { options: ExportOptions, lut: ByteArray, promise: Promise ->
      main.post {
        try {
          export(options, lut, promise)
        } catch (e: Exception) {
          active = null
          promise.reject(CodedException("Video gagal dibuat: ${e.message}", e))
        }
      }
    }

    AsyncFunction("cancel") {
      main.post { active?.cancel(); active = null }
      Unit
    }

    AsyncFunction("segment") { rgba: ByteArray -> (matte ?: Matte(context).also { matte = it }).run(rgba) }

    AsyncFunction("film") { options: FilmOptions, frames: ByteArray ->
      if (film != null) throw CodedException("Masih ada video yang diproses")
      val job = Film(context, options, frames) { sendEvent("onProgress", mapOf("value" to it)) }
      film = job
      try {
        Uri.fromFile(job.run()).toString()
      } catch (e: InterruptedException) {
        throw CodedException("Dibatalkan")
      } catch (e: Exception) {
        throw CodedException("Video gagal dibuat: ${e.message}", e)
      } finally {
        film = null
      }
    }

    Function("cancelFilm") { film?.cancelled = true }

    View(PreviewView::class) {
      Events("onTime")
      Prop("source") { view: PreviewView, uri: String -> view.source(uri) }
      Prop("paused") { view: PreviewView, value: Boolean -> view.paused(value) }
      Prop("muted") { view: PreviewView, value: Boolean -> view.muted(value) }
      Prop("range") { view: PreviewView, value: List<Double> -> view.range(value[0], value[1]) }
      Prop("crop") { view: PreviewView, value: List<Double> -> view.crop(FloatArray(4) { value[it].toFloat() }) }
      AsyncFunction("seek") { view: PreviewView, seconds: Double -> view.seek(seconds) }
      AsyncFunction("lut") { view: PreviewView, table: ByteArray -> view.lut(table) }
      OnViewDestroys { view: PreviewView -> view.release() }
    }
  }

  private fun <T> withRetriever(uri: String, use: (MediaMetadataRetriever) -> T): T {
    val r = MediaMetadataRetriever()
    try {
      r.setDataSource(context, Uri.parse(uri))
      return use(r)
    } finally {
      r.release()
    }
  }

  private fun export(o: ExportOptions, lut: ByteArray, promise: Promise) {
    if (active != null) throw IllegalStateException("masih ada video yang diproses")
    val (x, y, w, h) = o.crop
    val effects = mutableListOf<Effect>(
      Crop(
        (x * 2 - 1).toFloat().coerceIn(-1f, 1f), ((x + w) * 2 - 1).toFloat().coerceIn(-1f, 1f),
        (1 - (y + h) * 2).toFloat().coerceIn(-1f, 1f), (1 - y * 2).toFloat().coerceIn(-1f, 1f),
      ),
      Presentation.createForWidthAndHeight(o.width, o.height, Presentation.LAYOUT_STRETCH_TO_FIT),
      SingleColorLut.createFromCube(cube(lut)),
    )
    if (o.overlay.isNotEmpty()) {
      val png = Base64.decode(o.overlay, Base64.DEFAULT)
      val bitmap = BitmapFactory.decodeByteArray(png, 0, png.size)
      effects += OverlayEffect(ImmutableList.of<TextureOverlay>(BitmapOverlay.createStaticBitmapOverlay(bitmap)))
    }
    val item = MediaItem.Builder()
      .setUri(o.uri)
      .setClippingConfiguration(
        MediaItem.ClippingConfiguration.Builder()
          .setStartPositionMs((o.start * 1000).toLong())
          .setEndPositionMs((o.end * 1000).toLong())
          .build()
      )
      .build()
    val edited = EditedMediaItem.Builder(item)
      .setRemoveAudio(o.muted)
      .setEffects(Effects(emptyList(), effects))
      .build()
    // Video HDR dari HP baru diubah ke SDR supaya warna preset tetap benar.
    val composition = Composition.Builder(EditedMediaItemSequence.Builder(edited).build())
      .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
      .build()
    val output = File(context.cacheDir, "selaras-${System.currentTimeMillis()}.mp4")

    val encoder = DefaultEncoderFactory.Builder(context)
    if (o.bitrate > 0) encoder.setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(o.bitrate).build())

    val transformer = Transformer.Builder(context)
      .setEncoderFactory(encoder.build())
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
      .addListener(object : Transformer.Listener {
        override fun onCompleted(composition: Composition, exportResult: ExportResult) {
          active = null
          promise.resolve(Uri.fromFile(output).toString())
        }

        override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
          active = null
          output.delete()
          promise.reject(CodedException("Video gagal dibuat (${exportException.errorCodeName})", exportException))
        }
      })
      .build()
    active = transformer
    transformer.start(composition, output.path)

    val holder = ProgressHolder()
    main.post(object : Runnable {
      override fun run() {
        if (active !== transformer) return
        if (transformer.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
          sendEvent("onProgress", mapOf("value" to holder.progress / 100.0))
        }
        main.postDelayed(this, 250)
      }
    })
  }

  /** Data RGBA dengan urutan merah tercepat, lalu hijau, lalu biru. */
  private fun cube(data: ByteArray): Array<Array<IntArray>> {
    val n = Math.cbrt(data.size / 4.0).let { Math.round(it).toInt() }
    fun at(i: Int) = data[i].toInt() and 0xFF
    return Array(n) { r -> Array(n) { g -> IntArray(n) { b ->
      val i = ((b * n + g) * n + r) * 4
      Color.rgb(at(i), at(i + 1), at(i + 2))
    } } }
  }
}
