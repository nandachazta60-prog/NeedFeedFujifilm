package app.selaras.video

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import java.nio.FloatBuffer
import kotlin.math.sqrt

/** Pemotong objek utama (U-2-Net kecil) yang berjalan di HP, tanpa internet. */
class Matte(private val context: Context) {
  private val env = OrtEnvironment.getEnvironment()
  private val session: OrtSession by lazy { env.createSession(context.assets.open("u2netp.onnx").use { it.readBytes() }) }

  @Synchronized
  fun run(rgba: ByteArray): ByteArray {
    val n = rgba.size / 4
    val side = sqrt(n.toDouble()).toLong()
    fun at(i: Int, c: Int) = rgba[i * 4 + c].toInt() and 0xFF
    var top = 1
    for (i in 0 until n) for (c in 0..2) top = maxOf(top, at(i, c))
    val x = FloatBuffer.allocate(n * 3)
    for (c in 0..2) for (i in 0 until n) x.put((at(i, c) / top.toFloat() - MEAN[c]) / STD[c])
    x.rewind()
    OnnxTensor.createTensor(env, x, longArrayOf(1, 3, side, side)).use { input ->
      session.run(mapOf(session.inputNames.first() to input), setOf(session.outputNames.first())).use { result ->
        val d = FloatArray(n)
        (result[0] as OnnxTensor).floatBuffer.get(d)
        val low = d.min()
        val span = maxOf(d.max() - low, 1e-6f)
        return ByteArray(n) { ((d[it] - low) / span * 255).toInt().toByte() }
      }
    }
  }

  private companion object {
    val MEAN = floatArrayOf(0.485f, 0.456f, 0.406f)
    val STD = floatArrayOf(0.229f, 0.224f, 0.225f)
  }
}
