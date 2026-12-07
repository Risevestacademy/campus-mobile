package expo.modules.callkeepalive

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * A foreground service with an ongoing notification. While it runs, Android
 * keeps the app's process, its microphone and its sockets alive in the
 * background. It does no work of its own, beyond keeping the CPU awake so
 * the call and the socket's heartbeat keep going with the screen off.
 */
class CallKeepAliveService : Service() {
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val title = intent?.getStringExtra(EXTRA_TITLE)
      ?: applicationInfo.loadLabel(packageManager).toString()
    val text = intent?.getStringExtra(EXTRA_TEXT) ?: ""
    val microphone = intent?.getBooleanExtra(EXTRA_MICROPHONE, false) ?: false

    ensureChannel()
    val notification = buildNotification(title, text)

    // Once asked to start, the service must go foreground or Android stops
    // the app. Android 14 refuses the microphone type without the microphone
    // permission (the module checks it first, but it can be revoked), so
    // fall back to playback, which has no condition beyond being started
    // from the foreground.
    val inForeground =
      goForeground(notification, if (microphone) TYPE_MICROPHONE else TYPE_PLAYBACK) ||
        (microphone && goForeground(notification, TYPE_PLAYBACK))
    if (!inForeground) {
      stopSelf()
      return START_NOT_STICKY
    }
    acquireWakeLock()
    return START_NOT_STICKY
  }

  // Swiping the app away ends the call; don't leave the notification behind.
  override fun onTaskRemoved(rootIntent: Intent?) {
    stopSelf()
  }

  override fun onDestroy() {
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
    super.onDestroy()
  }

  private fun goForeground(notification: Notification, type: Int): Boolean =
    try {
      ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
      true
    } catch (error: Exception) {
      Log.w(TAG, "Couldn't start the call service in the foreground", error)
      false
    }

  // Held only while the service runs, so only during a call with others.
  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val power = getSystemService(PowerManager::class.java) ?: return
    wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "$TAG::call").apply {
      setReferenceCounted(false)
      acquire()
    }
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

  private fun buildNotification(title: String, text: String): Notification {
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
      // A one-colour icon: the launcher icon can crash some Android 8 devices.
      .setSmallIcon(R.drawable.call_keep_alive_notification)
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
