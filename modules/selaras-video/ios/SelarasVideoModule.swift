import AVFoundation
import CoreImage
import ExpoModulesCore
import UIKit

struct ExportOptions: Record {
  @Field var uri: String = ""
  @Field var start: Double = 0
  @Field var end: Double = 0
  @Field var muted: Bool = false
  /// Bagian gambar yang dipakai, 0..1 dari kiri atas: x, y, lebar, tinggi.
  @Field var crop: [Double] = [0, 0, 1, 1]
  /// PNG transparan berisi teks dan vignette.
  @Field var overlay: String = ""
  @Field var width: Int = 1080
  @Field var height: Int = 1920
  /// Bit per detik untuk gambar, 0 berarti pilihan perangkat.
  @Field var bitrate: Int = 0
}

final class VideoException: GenericException<String> {
  override var reason: String { param }
}

public class SelarasVideoModule: Module {
  private var active: AVAssetExportSession?

  public func definition() -> ModuleDefinition {
    Name("SelarasVideo")
    Events("onProgress")

    AsyncFunction("info") { (uri: URL) async throws -> [String: Double] in
      let asset = AVURLAsset(url: uri)
      let size = try await Self.displaySize(asset)
      let duration = try await asset.load(.duration)
      return ["width": size.width, "height": size.height, "duration": duration.seconds]
    }

    AsyncFunction("frame") { (uri: URL, seconds: Double, maxEdge: Int) async throws -> String in
      let generator = AVAssetImageGenerator(asset: AVURLAsset(url: uri))
      generator.appliesPreferredTrackTransform = true
      generator.maximumSize = CGSize(width: maxEdge, height: maxEdge)
      generator.requestedTimeToleranceBefore = CMTime(seconds: 0.05, preferredTimescale: 600)
      generator.requestedTimeToleranceAfter = CMTime(seconds: 0.05, preferredTimescale: 600)
      let image = try await generator.image(at: CMTime(seconds: seconds, preferredTimescale: 600)).image
      guard let jpeg = UIImage(cgImage: image).jpegData(compressionQuality: 0.92) else {
        throw VideoException("Gambar dari video tidak bisa dibaca")
      }
      return jpeg.base64EncodedString()
    }

    AsyncFunction("export") { (options: ExportOptions, lut: Data) async throws -> String in
      try await self.export(options, lut: lut)
    }

    AsyncFunction("cancel") {
      self.active?.cancelExport()
    }
  }

  private static func displaySize(_ asset: AVAsset) async throws -> CGSize {
    guard let track = try await asset.loadTracks(withMediaType: .video).first else {
      throw VideoException("File ini tidak berisi video")
    }
    let (size, transform) = try await track.load(.naturalSize, .preferredTransform)
    let box = CGRect(origin: .zero, size: size).applying(transform)
    return CGSize(width: abs(box.width), height: abs(box.height))
  }

  private func export(_ o: ExportOptions, lut: Data) async throws -> String {
    guard active == nil else { throw VideoException("Masih ada video yang diproses") }
    guard let url = URL(string: o.uri) else { throw VideoException("Video tidak ditemukan") }
    let asset = AVURLAsset(url: url)
    let size = try await Self.displaySize(asset)
    let target = CGSize(width: o.width, height: o.height)
    // Core Image menghitung y dari bawah.
    let crop = CGRect(
      x: o.crop[0] * size.width, y: (1 - o.crop[1] - o.crop[3]) * size.height,
      width: o.crop[2] * size.width, height: o.crop[3] * size.height)
    let place = CGAffineTransform(translationX: -crop.minX, y: -crop.minY)
      .concatenating(CGAffineTransform(scaleX: target.width / crop.width, y: target.height / crop.height))

    let edge = Int(cbrt(Double(lut.count / 4)).rounded())
    let cube = lut.map { Float($0) / 255 }.withUnsafeBufferPointer { Data(buffer: $0) }
    let overlay = Data(base64Encoded: o.overlay).flatMap { CIImage(data: $0) }
    let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!

    let composition = try await AVMutableVideoComposition.videoComposition(with: asset) { request in
      var image = request.sourceImage.transformed(by: place)
        .cropped(to: CGRect(origin: .zero, size: target))
        .applyingFilter("CIColorCubeWithColorSpace", parameters: [
          "inputCubeDimension": edge, "inputCubeData": cube, "inputColorSpace": sRGB,
        ])
      if let overlay { image = overlay.composited(over: image) }
      request.finish(with: image, context: nil)
    }
    composition.renderSize = target
    // Ruang warna SDR, supaya video HDR tidak menggeser warna preset.
    composition.colorPrimaries = AVVideoColorPrimaries_ITU_R_709_2
    composition.colorTransferFunction = AVVideoTransferFunction_ITU_R_709_2
    composition.colorYCbCrMatrix = AVVideoYCbCrMatrix_ITU_R_709_2

    guard let session = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetHighestQuality) else {
      throw VideoException("Video ini tidak bisa diekspor")
    }
    let output = FileManager.default.temporaryDirectory.appendingPathComponent("selaras-\(UUID().uuidString).mp4")
    session.videoComposition = composition
    session.outputURL = output
    session.outputFileType = .mp4
    session.shouldOptimizeForNetworkUse = true
    if o.bitrate > 0 { session.fileLengthLimit = Int64(Double(o.bitrate + 200_000) / 8 * (o.end - o.start)) }
    session.timeRange = CMTimeRange(
      start: CMTime(seconds: o.start, preferredTimescale: 600), end: CMTime(seconds: o.end, preferredTimescale: 600))
    if o.muted {
      let mix = AVMutableAudioMix()
      mix.inputParameters = try await asset.loadTracks(withMediaType: .audio).map {
        let p = AVMutableAudioMixInputParameters(track: $0)
        p.setVolume(0, at: .zero)
        return p
      }
      session.audioMix = mix
    }

    active = session
    defer { active = nil }
    let progress = Task { [weak self] in
      while !Task.isCancelled {
        self?.sendEvent("onProgress", ["value": session.progress])
        try? await Task.sleep(nanoseconds: 250_000_000)
      }
    }
    await session.export()
    progress.cancel()
    guard session.status == .completed else {
      throw VideoException("Video gagal dibuat: \(session.error?.localizedDescription ?? "dibatalkan")")
    }
    return output.absoluteString
  }
}
