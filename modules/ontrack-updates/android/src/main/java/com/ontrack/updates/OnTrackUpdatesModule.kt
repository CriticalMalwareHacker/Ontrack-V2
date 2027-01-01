package com.ontrack.updates

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.security.MessageDigest

@Suppress("DEPRECATION")
class OnTrackUpdatesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OnTrackUpdates")

    Function("installedBuild") {
      val context = requireNotNull(appContext.reactContext)
      context.packageManager.getPackageInfo(context.packageName, 0).versionCode
    }

    AsyncFunction("install") { digest: String ->
      val context = requireNotNull(appContext.reactContext)
      val manager = context.packageManager
      val file = File(context.cacheDir, "ontrack-update.apk")
      val hash = MessageDigest.getInstance("SHA-256")
      file.inputStream().buffered().use { input ->
        val buffer = ByteArray(65536)
        while (true) {
          val read = input.read(buffer)
          if (read < 0) break
          hash.update(buffer, 0, read)
        }
      }
      val actual = hash.digest().joinToString("") { "%02x".format(it) }
      if (actual != digest) return@AsyncFunction "invalid"
      val installed = manager.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
      val apk = manager.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNATURES)
      if (apk == null || apk.packageName != installed.packageName ||
          apk.signatures.isNullOrEmpty() || !apk.signatures.contentEquals(installed.signatures))
        return@AsyncFunction "invalid"
      if (apk.versionCode <= installed.versionCode) return@AsyncFunction "older"

      val needsPermission = Build.VERSION.SDK_INT >= 26 && !manager.canRequestPackageInstalls()
      val intent = if (needsPermission) {
        Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.packageName))
      } else {
        val uri = FileProvider.getUriForFile(context, context.packageName + ".FileSystemFileProvider", file)
        Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      if (needsPermission) "permission" else "opened"
    }
  }
}
