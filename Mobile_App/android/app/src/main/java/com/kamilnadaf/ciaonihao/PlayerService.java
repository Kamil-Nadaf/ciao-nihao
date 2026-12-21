package com.kamilnadaf.ciaonihao;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.*;
import org.json.JSONObject;

/** Keeps Listen playing with the screen locked, and shows the current word with previous, play/pause and next. */
public class PlayerService extends Service {
  static final String CH = "listen";
  static final int ID = 2;
  static final long IDLE_MS = 10 * 60 * 1000;      // paused this long: put the notification away
  static JSONObject now;
  static PlayerService live;

  MediaSession session;
  PowerManager.WakeLock wake;
  final Handler main = new Handler(Looper.getMainLooper());
  final Runnable idle = this::stopSelf;
  final BroadcastReceiver unplugged = new BroadcastReceiver() {
    @Override public void onReceive(Context c, Intent i) { page("pause", 0); }
  };

  static void update(Context c, JSONObject o) {
    now = o;
    if (live != null) { live.show(); return; }
    if (!o.optBoolean("playing")) return;
    try {
      Intent i = new Intent(c, PlayerService.class);
      if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    } catch (RuntimeException ignored) { }           // not allowed from the background: the sound still plays
  }
  static void stop(Context c) { c.stopService(new Intent(c, PlayerService.class)); }
  static void page(String action, double sec) { MainActivity a = MainActivity.live; if (a != null) a.js("__cn.media('" + action + "'," + sec + ")"); }

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public void onCreate() {
    super.onCreate();
    live = this;
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel(CH, "Listen player", NotificationManager.IMPORTANCE_LOW);
      ch.setShowBadge(false);
      getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }
    session = new MediaSession(this, "Ciao Nihao");
    session.setCallback(new MediaSession.Callback() {
      @Override public void onPlay() { page("play", 0); }
      @Override public void onPause() { page("pause", 0); }
      @Override public void onStop() { page("pause", 0); }
      @Override public void onSkipToNext() { page("nexttrack", 0); }
      @Override public void onSkipToPrevious() { page("previoustrack", 0); }
      @Override public void onSeekTo(long ms) { page("seekto", ms / 1000.0); }
    });
    session.setActive(true);
    wake = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ciaonihao:listen");
    wake.setReferenceCounted(false);
    registerReceiver(unplugged, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
  }

  @Override public int onStartCommand(Intent i, int flags, int id) {
    show();                                          // Android wants the notification at once after a start
    String a = i == null ? null : i.getAction();
    if ("close".equals(a)) { page("pause", 0); stopSelf(); }
    else if (a != null) page(a, 0);
    return START_NOT_STICKY;
  }

  void show() {
    JSONObject o = now == null ? new JSONObject() : now;
    boolean on = o.optBoolean("playing");
    String title = o.optString("title", "Ciao Nihao"), artist = o.optString("artist");
    session.setMetadata(new MediaMetadata.Builder()
      .putString(MediaMetadata.METADATA_KEY_TITLE, title).putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
      .putString(MediaMetadata.METADATA_KEY_ALBUM, o.optString("album")).putLong(MediaMetadata.METADATA_KEY_DURATION, o.optLong("dur"))
      .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, BitmapFactory.decodeResource(getResources(), R.mipmap.ic_fore)).build());
    session.setPlaybackState(new PlaybackState.Builder()
      .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP
        | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO)
      .setState(on ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, o.optLong("pos"), on ? (float) o.optDouble("rate", 1) : 0).build());
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
    b.setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(artist).setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(on).setOnlyAlertOnce(true).setShowWhen(false)
      .setContentIntent(PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
      .setDeleteIntent(tap("close", 9))
      .addAction(action(R.drawable.ic_prev, "Previous word", "previoustrack", 2))
      .addAction(on ? action(R.drawable.ic_pause, "Pause", "pause", 3) : action(R.drawable.ic_play, "Play", "play", 4))
      .addAction(action(R.drawable.ic_next, "Next word", "nexttrack", 5))
      .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
    if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
    try {
      if (Build.VERSION.SDK_INT >= 29) startForeground(ID, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
      else startForeground(ID, b.build());
    } catch (RuntimeException ignored) { }
    main.removeCallbacks(idle);
    if (on) wake.acquire(3 * 60 * 60 * 1000L);
    else { if (wake.isHeld()) wake.release(); main.postDelayed(idle, IDLE_MS); }
  }
  PendingIntent tap(String action, int code) {
    return PendingIntent.getService(this, code, new Intent(this, PlayerService.class).setAction(action), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }
  Notification.Action action(int icon, String label, String action, int code) {
    return new Notification.Action.Builder(Icon.createWithResource(this, icon), label, tap(action, code)).build();
  }

  @Override public void onTaskRemoved(Intent i) { stopSelf(); }
  @Override public void onDestroy() {
    live = null;
    main.removeCallbacksAndMessages(null);
    unregisterReceiver(unplugged);
    if (wake.isHeld()) wake.release();
    session.release();
    super.onDestroy();
  }
}
