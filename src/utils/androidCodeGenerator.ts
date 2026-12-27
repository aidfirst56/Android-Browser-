import { ExtensionItem, GeneratedFile, ProjectConfig } from '../types/browser';

export function generateAndroidProjectFiles(
  config: ProjectConfig,
  extensions: ExtensionItem[],
): GeneratedFile[] {
  const pkg = config.packageName || 'com.arabdev.foxstream';
  const pkgPath = pkg.replace(/\./g, '/');
  const geckoArtifact =
    config.geckoChannel === 'nightly'
      ? 'geckoview-nightly-arm64-v8a'
      : config.geckoChannel === 'beta'
        ? 'geckoview-beta-arm64-v8a'
        : 'geckoview-arm64-v8a';
  const geckoVersion =
    config.geckoChannel === 'release' ? '134.0.+' : '+';
  const trackingMode =
    config.trackingProtection === 'strict'
      ? 'ContentBlocking.AntiTracking.STRICT'
      : 'ContentBlocking.AntiTracking.DEFAULT';
  const activeExtNames = extensions
    .filter((e) => e.installed && e.enabled)
    .map((e) => e.slug);

  const githubWorkflowYml = `name: بناء ملف APK لمتصفح أندرويد

on:
  push:
    branches: [ "main", "master" ]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  build-apk:
    name: تجميع ملف app-debug.apk
    runs-on: ubuntu-latest

    steps:
      - name: جلب ملفات المشروع
        uses: actions/checkout@v4

      - name: إعداد Java JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"

      - name: Configure pre-installed Android SDK
        run: |
          SDK_DIR="\${ANDROID_HOME:-\${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
          echo "sdk.dir=\$SDK_DIR" > local.properties
          SDKMANAGER="\$SDK_DIR/cmdline-tools/latest/bin/sdkmanager"
          if [ -x "\$SDKMANAGER" ]; then
            yes | "\$SDKMANAGER" --licenses > /dev/null 2>&1 || true
            "\$SDKMANAGER" "platform-tools" "platforms;android-35" "build-tools;35.0.0" || true
          fi

      - name: إعداد Gradle 8.9
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: "8.9"

      - name: بناء ملف التشغيل APK
        run: gradle assembleDebug --no-daemon --stacktrace

      - name: رفع ملف APK للتحميل
        uses: actions/upload-artifact@v4
        with:
          name: ${pkg.replace(/\./g, '-')}-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
          retention-days: 30
`;

  const rootBuildGradle = `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx3072m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`;

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
        maven { url = uri("https://maven.mozilla.org/maven2/") }
    }
}

rootProject.name = "FoxStreamBrowser"
include(":app")
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        buildConfigField("int", "DEFAULT_DOWNLOAD_THREADS", "${config.defaultThreads}")
        buildConfigField("boolean", "HTTPS_ONLY_MODE", "${config.httpsOnly}")
        buildConfigField("boolean", "AUTO_SNIFF_VIDEOS", "${config.autoSniffVideos}")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    buildFeatures {
        viewBinding = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    // محرك فايرفوكس GeckoView (${config.geckoChannel})
    implementation("org.mozilla.geckoview:${geckoArtifact}:${geckoVersion}")

    // مشغل الفيديو المخصص Media3 / ExoPlayer
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-ui:1.5.1")
    implementation("androidx.media3:media3-exoplayer-hls:1.5.1")

    // محرك التحميل متعدد المسارات
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    // واجهة أندرويد الحديثة
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
}
`;

  const proguardRules = `-keep class org.mozilla.geckoview.** { *; }
-keep class androidx.media3.** { *; }
-dontwarn okhttp3.**
`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${config.appName}</string>
</resources>
`;

  const themesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.FoxStream" parent="Theme.Material3.DayNight.NoActionBar" />
</resources>
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:allowBackup="false"
        android:supportsRtl="true"
        android:label="@string/app_name"
        android:theme="@style/Theme.FoxStream">

        <activity
            android:name=".MainBrowserActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
            android:supportsPictureInPicture="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name=".downloader.MultiThreadDownloadService"
            android:foregroundServiceType="dataSync"
            android:exported="false" />
    </application>
</manifest>
`;

  const mainActivityKt = `package ${pkg}

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import ${pkg}.downloader.MultiThreadDownloader
import ${pkg}.privacy.PrivacyShieldManager
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoView
import org.mozilla.geckoview.WebExtension

/**
 * النشاط الرئيسي لمتصفح ${config.appName}
 * يدمج GeckoView مع مدير الخصوصية وإضافات WebExtensions وملتقط الفيديو.
 */
class MainBrowserActivity : AppCompatActivity() {

    private lateinit var geckoView: GeckoView
    private lateinit var runtime: GeckoRuntime
    private lateinit var session: GeckoSession
    private lateinit var privacyShield: PrivacyShieldManager
    private lateinit var downloader: MultiThreadDownloader

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        geckoView = GeckoView(this)
        setContentView(geckoView)

        privacyShield = PrivacyShieldManager()
        downloader = MultiThreadDownloader(
            defaultThreads = ${config.defaultThreads},
            outputDir = getExternalFilesDir("Downloads") ?: filesDir
        )

        val settingsBuilder = GeckoRuntimeSettings.Builder()
            .javaScriptEnabled(true)
            .consoleOutput(false)

        privacyShield.applyTo(settingsBuilder)
        runtime = GeckoRuntime.create(this, settingsBuilder.build())

        // تثبيت إضافة التقاط الفيديو المدمجة لربطها بالمشغل ومدير التحميل
        if (${config.autoSniffVideos}) {
            runtime.webExtensionController
                .ensureBuiltIn("resource://android/assets/extensions/video_sniffer/", "sniffer@${pkg}")
                .accept(
                    { extension -> attachNativeBridge(extension) },
                    { error -> error?.printStackTrace() }
                )
        }

        session = GeckoSession()
        session.open(runtime)
        geckoView.setSession(session)
        session.loadUri("https://www.mozilla.org")
    }

    private fun attachNativeBridge(extension: WebExtension?) {
        extension ?: return
        session.webExtensionController.setMessageDelegate(
            extension,
            object : WebExtension.MessageDelegate {
                override fun onMessage(
                    nativeApp: String,
                    message: Any,
                    sender: WebExtension.MessageSender
                ): GeckoResult<Any>? {
                    // استلام رابط الفيديو الملتقط وتمريره إلى مشغل UC أو التحميل متعدد المسارات
                    return null
                }
            },
            "foxstreamNative"
        )
    }

    override fun onDestroy() {
        session.close()
        super.onDestroy()
    }
}
`;

  const privacyKt = `package ${pkg}.privacy

import org.mozilla.geckoview.ContentBlocking
import org.mozilla.geckoview.GeckoRuntimeSettings

/**
 * إعدادات الخصوصية وحماية التتبع المستندة إلى معايير فايرفوكس.
 */
class PrivacyShieldManager {

    fun applyTo(settings: GeckoRuntimeSettings.Builder) {
        val cbSettings = ContentBlocking.Settings.Builder()
            .antiTracking(${trackingMode})
            .safeBrowsing(ContentBlocking.SafeBrowsing.DEFAULT)
            .cookieBehavior(
                ${config.blockSocialCookies ? 'ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS' : 'ContentBlocking.CookieBehavior.ACCEPT_ALL'}
            )
            .enhancedTrackingProtectionLevel(
                ${config.trackingProtection === 'strict' ? 'ContentBlocking.EtpLevel.STRICT' : 'ContentBlocking.EtpLevel.DEFAULT'}
            )
            .build()

        settings
            .contentBlocking(cbSettings)
            .allowInsecureConnections(
                ${config.httpsOnly ? 'GeckoRuntimeSettings.HTTPS_ONLY' : 'GeckoRuntimeSettings.ALLOW_ALL'}
            )
    }
}
`;

  const videoPlayerKt = `package ${pkg}.player

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioManager
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.Window
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackParameters
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlin.math.abs

/**
 * مشغل فيديو مخصص بأسلوب UC Browser:
 * - إيماءة رأسية يسار: السطوع
 * - إيماءة رأسية يمين: الصوت
 * - إيماءة أفقية: التقديم والترجيع
 * - تحكم في السرعة والأبعاد وقفل الشاشة وتشغيل الخلفية.
 */
class UCVideoPlayerController(
    private val context: Context,
    private val window: Window,
    private val playerView: PlayerView
) {
    private val player: ExoPlayer = ExoPlayer.Builder(context).build()
    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private var isLocked = false
    private val gesturesEnabled = ${config.enableGestures}

    init {
        playerView.player = player
        attachGestures()
    }

    fun playStream(url: String, speed: Float = 1.0f) {
        player.setMediaItem(MediaItem.fromUri(url))
        player.playbackParameters = PlaybackParameters(speed)
        player.prepare()
        player.playWhenReady = true
    }

    fun setAspectMode(mode: String) {
        playerView.resizeMode = when (mode) {
            "fill" -> AspectRatioFrameLayout.RESIZE_MODE_ZOOM
            "stretch" -> AspectRatioFrameLayout.RESIZE_MODE_FILL
            else -> AspectRatioFrameLayout.RESIZE_MODE_FIT
        }
    }

    fun setLocked(locked: Boolean) {
        isLocked = locked
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun attachGestures() {
        val detector = GestureDetector(context, object : GestureDetector.SimpleOnGestureListener() {
            override fun onScroll(
                e1: MotionEvent?,
                e2: MotionEvent,
                distanceX: Float,
                distanceY: Float
            ): Boolean {
                if (!gesturesEnabled || isLocked || e1 == null) return false
                if (abs(distanceX) > abs(distanceY)) {
                    val deltaMs = (-distanceX * 120).toLong()
                    player.seekTo((player.currentPosition + deltaMs).coerceAtLeast(0L))
                } else if (e1.x < playerView.width / 2f) {
                    val lp = window.attributes
                    val next = (lp.screenBrightness + distanceY / playerView.height).coerceIn(0.05f, 1f)
                    lp.screenBrightness = next
                    window.attributes = lp
                } else {
                    val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                    val cur = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
                    val step = if (distanceY > 0) 1 else -1
                    audioManager.setStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        (cur + step).coerceIn(0, max),
                        0
                    )
                }
                return true
            }
        })

        playerView.setOnTouchListener { _, event ->
            detector.onTouchEvent(event)
            true
        }
    }

    fun release() {
        player.release()
    }
}
`;

  const downloaderKt = `package ${pkg}.downloader

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.RandomAccessFile

/**
 * محرك تحميل فيديو متعدد المسارات (${config.defaultThreads} اتصالات متوازية افتراضياً)
 * باستخدام HTTP Range Requests لزيادة سرعة التنزيل ودعم الاستكمال.
 */
class MultiThreadDownloader(
    private val defaultThreads: Int = ${config.defaultThreads},
    private val outputDir: File
) {
    private val client = OkHttpClient.Builder().build()

    suspend fun downloadParallel(
        url: String,
        fileName: String,
        threadCount: Int = defaultThreads,
        onProgress: (percent: Int) -> Unit
    ): File = withContext(Dispatchers.IO) {
        val target = File(outputDir, fileName)
        val contentLength = fetchContentLength(url)
        val safeThreads = threadCount.coerceIn(1, 16)

        RandomAccessFile(target, "rw").use { raf ->
            raf.setLength(contentLength)
        }

        val chunkSize = contentLength / safeThreads
        var completedChunks = 0

        val jobs = (0 until safeThreads).map { index ->
            async {
                val start = index * chunkSize
                val end = if (index == safeThreads - 1) contentLength - 1 else (start + chunkSize - 1)
                downloadRange(url, target, start, end)
                synchronized(this@MultiThreadDownloader) {
                    completedChunks++
                    onProgress((completedChunks * 100) / safeThreads)
                }
            }
        }
        jobs.awaitAll()
        target
    }

    private fun fetchContentLength(url: String): Long {
        val req = Request.Builder().url(url).head().build()
        client.newCall(req).execute().use { res ->
            return res.header("Content-Length")?.toLongOrNull() ?: 0L
        }
    }

    private fun downloadRange(url: String, target: File, start: Long, end: Long) {
        val req = Request.Builder()
            .url(url)
            .header("Range", "bytes=$start-$end")
            .build()
        client.newCall(req).execute().use { res ->
            val body = res.body ?: return
            RandomAccessFile(target, "rw").use { raf ->
                raf.seek(start)
                body.byteStream().use { input ->
                    val buffer = ByteArray(16 * 1024)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        raf.write(buffer, 0, read)
                    }
                }
            }
        }
    }
}
`;

  const downloadServiceKt = `package ${pkg}.downloader

import android.app.Service
import android.content.Intent
import android.os.IBinder

/**
 * خدمة خلفية (Foreground Service) لاستكمال التحميلات متعددة المسارات حتى عند إغلاق الشاشة.
 */
class MultiThreadDownloadService : Service() {
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
`;

  const extManifest = JSON.stringify(
    {
      manifest_version: 2,
      name: 'Video Sniffer Pro',
      version: '2.4.0',
      description: 'التقاط روابط الفيديو من الصفحات وتمريرها للمشغل والتحميل السريع.',
      permissions: ['activeTab', 'webRequest', 'nativeMessaging', '<all_urls>'],
      content_scripts: [
        {
          matches: ['<all_urls>'],
          js: ['content.js'],
          run_at: 'document_idle',
        },
      ],
      browser_specific_settings: {
        gecko: {
          id: `sniffer@${pkg}`,
          strict_min_version: '115.0',
        },
      },
    },
    null,
    2,
  );

  const extContentJs = `// يراقب عناصر <video> داخل الصفحة ويرسلها إلى التطبيق الأصلي عبر nativeMessaging
(() => {
  const seen = new Set();

  function reportVideo(src) {
    if (!src || seen.has(src)) return;
    seen.add(src);
    browser.runtime.sendNativeMessage('foxstreamNative', {
      type: 'VIDEO_DETECTED',
      url: src,
      title: document.title,
      pageUrl: location.href,
    });
  }

  function scan() {
    document.querySelectorAll('video').forEach((video) => {
      if (video.currentSrc) reportVideo(video.currentSrc);
      video.querySelectorAll('source').forEach((s) => reportVideo(s.src));
    });
  }

  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
`;

  const readme = `# ${config.appName}

مشروع متصفح أندرويد مبني على **Mozilla GeckoView** وجاهز للبناء التلقائي عبر **GitHub Actions** أو **Android Studio**:
- دعم إضافات **WebExtensions** (الإضافات المفعلة حالياً: ${activeExtNames.length > 0 ? activeExtNames.join(', ') : 'بدون إضافات مفعلة'}).
- مشغل فيديو مخصص بأسلوب **UC Browser** باستخدام **Media3 / ExoPlayer** مع إيماءات السطوع والصوت والتمرير.
- محرك تحميل فيديو متعدد المسارات (${config.defaultThreads} اتصالات متوازية افتراضياً عبر HTTP Range).
- حماية من التتبع بمستوى **${config.trackingProtection === 'strict' ? 'صارم' : 'قياسي'}** ووضع **HTTPS-Only: ${config.httpsOnly ? 'مفعل' : 'معطل'}**.

## بناء ملف APK تلقائياً عبر GitHub (بدون Android Studio)
1. أنشئ مستودعاً جديداً على **GitHub**.
2. فك ضغط هذا المشروع وارفع **جميع الملفات** بما فيها المجلد المخفي \`.github/workflows/build-apk.yml\`.
3. افتح تبويب **Actions** داخل المستودع على GitHub.
4. سيبدأ التشغيل تلقائياً (أو اضغط **Run workflow** يدوياً).
5. بعد انتهاء البناء، حمّل الملف الجاهز **app-debug.apk** من قسم **Artifacts** وثبّته على هاتف أندرويد.

## البناء محلياً عبر Android Studio
1. فك ضغط المشروع وافتح المجلد داخل **Android Studio Ladybug** أو أحدث.
2. انتظر مزامنة Gradle وتحميل حزمة \`org.mozilla.geckoview:${geckoArtifact}:${geckoVersion}\`.
3. اختر **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
`;

  return [
    {
      path: '.github/workflows/build-apk.yml',
      language: 'yaml',
      category: 'github',
      description: 'ملف تشغيل GitHub Actions لبناء APK تلقائياً',
      content: githubWorkflowYml,
    },
    {
      path: 'settings.gradle.kts',
      language: 'kotlin',
      category: 'gradle',
      description: 'مستودعات Mozilla Maven وإعداد اسم المشروع',
      content: settingsGradle,
    },
    {
      path: 'build.gradle.kts',
      language: 'kotlin',
      category: 'gradle',
      description: 'إضافات Android Gradle وKotlin الأساسية',
      content: rootBuildGradle,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      category: 'gradle',
      description: 'إعدادات الذاكرة وAndroidX لـ Gradle',
      content: gradleProperties,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'kotlin',
      category: 'gradle',
      description: 'تبعيات GeckoView وMedia3 وOkHttp وإعدادات المسارات',
      content: appBuildGradle,
    },
    {
      path: 'app/proguard-rules.pro',
      language: 'text',
      category: 'gradle',
      description: 'قواعد الحفاظ على كلاسات GeckoView وMedia3',
      content: proguardRules,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      category: 'xml',
      description: 'الأذونات ودعم RTL وصورة داخل صورة وخدمة التحميل',
      content: manifestXml,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      category: 'xml',
      description: 'اسم التطبيق العربي داخل أندرويد',
      content: stringsXml,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      category: 'xml',
      description: 'سمة Material 3 الأساسية للتطبيق',
      content: themesXml,
    },
    {
      path: `app/src/main/java/${pkgPath}/MainBrowserActivity.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'تشغيل GeckoView وربط الإضافات المدمجة بالمشغل',
      content: mainActivityKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/privacy/PrivacyShieldManager.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'إدارة حجب التتبع وملفات تعريف الارتباط وHTTPS-Only',
      content: privacyKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/player/UCVideoPlayerController.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'مشغل فيديو بإيماءات السطوع والصوت والتمرير والسرعة',
      content: videoPlayerKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/downloader/MultiThreadDownloader.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'تحميل فيديو متوازي عبر HTTP Range بعدة مسارات',
      content: downloaderKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/downloader/MultiThreadDownloadService.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'خدمة الخلفية لاستكمال التحميلات',
      content: downloadServiceKt,
    },
    {
      path: 'app/src/main/assets/extensions/video_sniffer/manifest.json',
      language: 'json',
      category: 'extension',
      description: 'تعريف إضافة WebExtension لالتقاط روابط الفيديو',
      content: extManifest,
    },
    {
      path: 'app/src/main/assets/extensions/video_sniffer/content.js',
      language: 'javascript',
      category: 'extension',
      description: 'سكربت التقاط الفيديو وإرساله إلى كود Kotlin',
      content: extContentJs,
    },
    {
      path: 'README.md',
      language: 'markdown',
      category: 'docs',
      description: 'خطوات البناء عبر GitHub Actions أو Android Studio',
      content: readme,
    },
  ];
}
