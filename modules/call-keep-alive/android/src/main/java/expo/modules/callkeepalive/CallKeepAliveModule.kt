package expo.modules.callkeepalive

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Starts and stops [CallKeepAliveService] from JS. */
class CallKeepAliveModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CallKeepAlive")

    /**
     * Starts the service, or updates its notification if it's running.
     * Resolves false when Android won't allow it, e.g. when asked from the
     * background on Android 12+.
     */
    AsyncFunction("start") { title: String, text: String ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      // The microphone type only with the permission to use it.
      val microphone = ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.RECORD_AUDIO
      ) == PackageManager.PERMISSION_GRANTED
      val intent = Intent(context, CallKeepAliveService::class.java)
        .putExtra(CallKeepAliveService.EXTRA_TITLE, title)
        .putExtra(CallKeepAliveService.EXTRA_TEXT, text)
        .putExtra(CallKeepAliveService.EXTRA_MICROPHONE, microphone)
      try {
        ContextCompat.startForegroundService(context, intent)
        true
      } catch (error: Exception) {
        Log.w("CallKeepAlive", "Couldn't start the call service", error)
        false
      }
    }

    AsyncFunction("stop") {
      appContext.reactContext?.let { context ->
        context.stopService(Intent(context, CallKeepAliveService::class.java))
      }
      Unit
    }
  }
}
