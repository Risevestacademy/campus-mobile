package expo.modules.callkeepalive

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * A foreground service with an ongoing notification. While it runs, Android
 * keeps the app's process, its microphone and its sockets alive in the
 * background. It does no work of its own.
 */
class CallKeepAliveService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val title = intent?.getStringExtra(EXTRA_TITLE) ?: "In a call"
    val text = intent?.getStringExtra(EXTRA_TEXT) ?: ""
    val microphone = intent?.getBooleanExtra(EXTRA_MICROPHONE, false) ?: false

    ensureChannel()
    val notification = buildNotification(title, text)

    // Android 14 refuses a microphone service without the microphone
    // permission. A service that never goes foreground crashes the app, so
    // fall back to playback, and stop only if that fails too.
    if (!goForeground(notification, if (microphone) TYPE_MICROPHONE else TYPE_PLAYBACK) &&
      !(microphone && goForeground(notification, TYPE_PLAYBACK))
    ) {
      stopSelf()
    }
    return START_NOT_STICKY
  }

  // Swiping the app away ends the call; don't leave the notification behind.
  override fun onTaskRemoved(rootIntent: Intent?) {
    stopSelf()
  }

  private fun goForeground(notification: android.app.Notification, type: Int): Boolean =
    try {
      ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
      true
    } catch (error: Exception) {
      Log.w(TAG, "Couldn't start the call service in the foreground", error)
      false
    }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(NotificationManager::class.java) ?: return
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "Calls", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Shown while you're in a call on campus"
        setShowBadge(false)
      }
    )
  }

  private fun buildNotification(title: String, text: String): android.app.Notification {
    // Tapping it brings the app back.
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val contentIntent = launch?.let {
      PendingIntent.getActivity(
        this,
        0,
        it,
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      )
    }
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(text)
      .setSmallIcon(applicationInfo.icon)
      .setContentIntent(contentIntent)
      .setOngoing(true)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()
  }

  companion object {
    private const val TAG = "CallKeepAlive"
    private const val CHANNEL_ID = "campus-call"
    private const val NOTIFICATION_ID = 4710

    const val EXTRA_TITLE = "title"
    const val EXTRA_TEXT = "text"
    const val EXTRA_MICROPHONE = "microphone"

    private val TYPE_MICROPHONE =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
      } else {
        0
      }
    private val TYPE_PLAYBACK =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      } else {
        0
      }
  }
}
