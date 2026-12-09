package com.resiliencetechlabs.nearby.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File

object Photos {
    /** Reads an image, fixes its rotation, shrinks it to [max] px and returns JPEG bytes. */
    suspend fun compress(ctx: Context, uri: Uri, max: Int = 1600, quality: Int = 82): ByteArray = withContext(Dispatchers.IO) {
        val cr = ctx.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        cr.openInputStream(uri)!!.use { BitmapFactory.decodeStream(it, null, bounds) }
        var sample = 1; while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= max) sample *= 2
        var bmp = cr.openInputStream(uri)!!.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) }
            ?: throw IllegalStateException("This photo could not be opened.")
        val rot = runCatching { cr.openInputStream(uri)!!.use { ExifInterface(it).rotationDegrees } }.getOrDefault(0)
        val scale = minOf(1f, max.toFloat() / maxOf(bmp.width, bmp.height))
        if (rot != 0 || scale < 1f) {
            val m = Matrix().apply { postScale(scale, scale); postRotate(rot.toFloat()) }
            bmp = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true)
        }
        ByteArrayOutputStream().use { out -> bmp.compress(Bitmap.CompressFormat.JPEG, quality, out); out.toByteArray() }
    }
}

class PhotoPicker(val gallery: () -> Unit, val camera: () -> Unit)

/** Gallery + camera pickers that hand back image Uris. */
@Composable
fun rememberPhotoPicker(multi: Boolean = false, onPicked: (List<Uri>) -> Unit): PhotoPicker {
    val ctx = LocalContext.current
    val pending = remember { mutableStateOf<Uri?>(null) }
    val one = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { it?.let { u -> onPicked(listOf(u)) } }
    val many = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(6)) { if (it.isNotEmpty()) onPicked(it) }
    val cam = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok -> if (ok) pending.value?.let { onPicked(listOf(it)) } }
    return remember {
        PhotoPicker(
            gallery = { val r = PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly); if (multi) many.launch(r) else one.launch(r) },
            camera = {
                val f = File(ctx.cacheDir, "camera").apply { mkdirs() }.resolve("photo-${System.currentTimeMillis()}.jpg")
                val u = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f); pending.value = u
                runCatching { cam.launch(u) }.onFailure { com.resiliencetechlabs.nearby.data.AppState.toast("No camera app found.") }
            },
        )
    }
}
