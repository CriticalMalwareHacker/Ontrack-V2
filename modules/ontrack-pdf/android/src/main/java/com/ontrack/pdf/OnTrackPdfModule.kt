package com.ontrack.pdf

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Point
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.TimeUnit
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

class OnTrackPdfModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OnTrackPdf")
    AsyncFunction("readPages") { uri: String ->
      val context = requireNotNull(appContext.reactContext)
      val file = requireNotNull(context.contentResolver.openFileDescriptor(Uri.parse(uri), "r")) {
        "This PDF could not be opened."
      }
      file.use { descriptor ->
        require(descriptor.statSize <= 10 * 1024 * 1024) { "Choose a PDF up to 10 MB." }
        PdfRenderer(descriptor).use { pdf ->
          require(pdf.pageCount in 1..4) { "Choose a timetable PDF with up to 4 pages." }
          val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
          try {
            (0 until pdf.pageCount).map { index ->
              pdf.openPage(index).use { page ->
                val scale = 2560f / max(page.width, page.height)
                val bitmap = Bitmap.createBitmap(
                  max(1, ceil(page.width * scale).toInt()),
                  max(1, ceil(page.height * scale).toInt()),
                  Bitmap.Config.ARGB_8888
                )
                bitmap.eraseColor(Color.WHITE)
                try {
                  page.render(bitmap, null, Matrix().apply { setScale(scale, scale) }, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                  val grid = findGrid(bitmap)
                  try {
                    val image = grid.bitmap
                    val recognized = Tasks.await(
                      recognizer.process(InputImage.fromBitmap(image, 0)),
                      45, TimeUnit.SECONDS
                    )
                    val detections = recognized.textBlocks.flatMap { it.lines }.flatMap { line ->
                      line.elements.mapNotNull { element ->
                        val corners = element.cornerPoints ?: element.boundingBox?.let { bounds ->
                          arrayOf(Point(bounds.left, bounds.top), Point(bounds.right, bounds.top),
                            Point(bounds.right, bounds.bottom), Point(bounds.left, bounds.bottom))
                        } ?: return@mapNotNull null
                        mapOf(
                          "text_prediction" to mapOf("text" to element.text),
                          "bounding_box" to mapOf("points" to corners.map { point ->
                            mapOf("x" to point.x.toDouble() / image.width, "y" to point.y.toDouble() / image.height)
                          })
                        )
                      }
                    }
                    mapOf("rows" to grid.rows, "detections" to detections)
                  } finally {
                    if (grid.bitmap !== bitmap) grid.bitmap.recycle()
                  }
                } finally {
                  bitmap.recycle()
                }
              }
            }
          } finally {
            recognizer.close()
          }
        }
      }
    }
  }
}

private data class Grid(val bitmap: Bitmap, val rows: List<Map<String, Any>>)

private fun peaks(scores: IntArray, threshold: Double, gap: Int): List<Int> {
  val lines = mutableListOf<Int>()
  var previous = -gap - 1
  for (i in scores.indices) {
    if (scores[i] < threshold) continue
    if (i - previous > gap) lines.add(i)
    else if (scores[i] > scores[lines.last()]) lines[lines.lastIndex] = i
    previous = i
  }
  return lines
}

private fun findGrid(bitmap: Bitmap): Grid {
  val width = bitmap.width
  val height = bitmap.height
  val pixels = IntArray(width * height)
  bitmap.getPixels(pixels, 0, width, 0, 0, width, height)
  fun dark(x: Int, y: Int) = Color.red(pixels[y * width + x]) < 150
  val scores = IntArray(height) { y -> (0 until width).count { x -> dark(x, y) } }
  val maxScore = scores.max()
  if (maxScore < width * 0.33) return Grid(bitmap, emptyList())
  val lines = peaks(scores, maxScore * 0.62, 9)
  if (lines.size < 5 || lines.last() - lines.first() < height * 0.25) return Grid(bitmap, emptyList())

  // The heading immediately above the grid can give the default classroom.
  val top = max(0, lines.first() - (height * 0.065).toInt())
  val croppedHeight = min(height, lines.last() + 15) - top
  val cropped = Bitmap.createBitmap(width, croppedHeight, Bitmap.Config.ARGB_8888)
  val canvas = Canvas(cropped)
  // Darken text and brighten the shaded cells before removing grid rules.
  val contrast = Paint().apply {
    colorFilter = ColorMatrixColorFilter(ColorMatrix(floatArrayOf(
      0.40f, 0.79f, 0.16f, 0f, -35f,
      0.40f, 0.79f, 0.16f, 0f, -35f,
      0.40f, 0.79f, 0.16f, 0f, -35f,
      0f, 0f, 0f, 1f, 0f
    )))
  }
  canvas.drawBitmap(bitmap, 0f, -top.toFloat(), contrast)
  val white = Paint().apply { color = Color.WHITE }
  val rows = lines.zipWithNext().mapNotNull { (first, last) ->
    if (last - first < 18) return@mapNotNull null
    val verticalScores = IntArray(width) { x -> (first + 5 until last - 5).count { y -> dark(x, y) } }
    val vertical = peaks(verticalScores, (last - first - 10) * 0.68, 9)
    vertical.forEach { x ->
      canvas.drawRect((x - 4).toFloat(), (first - top).toFloat(), (x + 5).toFloat(), (last - top).toFloat(), white)
    }
    mapOf(
      "top" to (first - top).toDouble() / croppedHeight,
      "bottom" to (last - top).toDouble() / croppedHeight,
      "lines" to vertical.map { it.toDouble() / width }
    )
  }
  lines.forEach { y ->
    canvas.drawRect(0f, (y - top - 4).toFloat(), width.toFloat(), (y - top + 5).toFloat(), white)
  }
  return Grid(cropped, rows)
}
