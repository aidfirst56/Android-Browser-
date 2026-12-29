package com.arabdev.foxstream

import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.arabdev.foxstream.data.BrowserStore
import com.arabdev.foxstream.util.AppStrings
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.WebExtension
import org.mozilla.geckoview.WebExtensionController

data class CatalogAddon(
    val name: String,
    val summaryEn: String,
    val summaryAr: String,
    val xpiUrl: String
)

class ExtensionsActivity : AppCompatActivity() {

    private lateinit var runtime: GeckoRuntime
    private lateinit var store: BrowserStore
    private lateinit var installedContainer: LinearLayout
    private lateinit var catalogContainer: LinearLayout

    private val isAr: Boolean
        get() = store.isArabic

    private fun tr(en: String, ar: String): String = AppStrings.t(isAr, en, ar)

    private val catalog = listOf(
        CatalogAddon(
            name = "uBlock Origin",
            summaryEn = "Block ads and trackers for faster browsing",
            summaryAr = "حجب الإعلانات وأدوات التتبع لتسريع التصفح",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/ublock-origin/latest.xpi"
        ),
        CatalogAddon(
            name = "Dark Reader",
            summaryEn = "Enable dark mode on every website",
            summaryAr = "تحويل مواقع الويب إلى الوضع الداكن",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/darkreader/latest.xpi"
        ),
        CatalogAddon(
            name = "Privacy Badger",
            summaryEn = "Automatically block invisible trackers",
            summaryAr = "حظر المتتبعات المخفية تلقائياً",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/privacy-badger17/latest.xpi"
        ),
        CatalogAddon(
            name = "SponsorBlock",
            summaryEn = "Skip sponsor segments inside videos",
            summaryAr = "تخطي المقاطع الدعائية داخل الفيديو تلقائياً",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/sponsorblock/latest.xpi"
        )
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_extensions)

        store = BrowserStore(this)
        val root = findViewById<LinearLayout>(R.id.extRoot)
        root.layoutDirection = if (isAr) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        runtime = GeckoRuntimeProvider.get(this)
        ExtensionPromptHelper.attach(this, runtime, isAr)

        installedContainer = findViewById(R.id.extInstalledContainer)
        catalogContainer = findViewById(R.id.extCatalogContainer)

        val backBtn = findViewById<ImageButton>(R.id.extBackBtn)
        backBtn.setImageResource(if (isAr) R.drawable.ic_forward else R.drawable.ic_back)
        backBtn.setOnClickListener { finish() }

        findViewById<TextView>(R.id.extHeaderTitle).text = tr("Extensions", "الإضافات")
        findViewById<TextView>(R.id.extCompatNote).text = tr(
            "Supports Firefox for Android WebExtensions and compatible .xpi add-ons. Tap Install to approve permissions and add it.",
            "يدعم إضافات فايرفوكس الخاصة بأندرويد وملفات .xpi المتوافقة. اضغط تثبيت ثم وافق على الصلاحيات لإضافتها."
        )
        findViewById<TextView>(R.id.extInstallSectionTitle).text = tr("Install from .xpi URL", "تثبيت إضافة من رابط")
        findViewById<TextView>(R.id.extRecommendedTitle).text = tr("Recommended Add-ons", "إضافات مقترحة")
        findViewById<TextView>(R.id.extInstalledTitle).text = tr("Installed Extensions", "الإضافات المثبتة حالياً")

        val openStoreBtn = findViewById<Button>(R.id.extOpenStoreBtn)
        openStoreBtn.text = tr("Browse Firefox Add-ons Store", "فتح متجر إضافات فايرفوكس")
        openStoreBtn.setOnClickListener {
            val storeUrl = if (isAr) {
                "https://addons.mozilla.org/ar/android/"
            } else {
                "https://addons.mozilla.org/en-US/android/"
            }
            val intent = Intent(this, MainBrowserActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra("open_url", storeUrl)
            }
            startActivity(intent)
        }

        val urlInput = findViewById<EditText>(R.id.extUrlInput)
        val installBtn = findViewById<Button>(R.id.extInstallBtn)
        installBtn.text = tr("Install", "تثبيت")

        installBtn.setOnClickListener {
            val url = urlInput.text.toString().trim()
            if (url.startsWith("http")) {
                installFromUrl(url)
                urlInput.setText("")
            } else {
                Toast.makeText(this, tr("Enter a valid add-on URL", "أدخل رابط إضافة صحيحاً"), Toast.LENGTH_SHORT).show()
            }
        }

        renderCatalog()
        refreshInstalled()
    }

    override fun onResume() {
        super.onResume()
        ExtensionPromptHelper.attach(this, runtime, isAr)
        refreshInstalled()
    }

    private fun renderCatalog() {
        catalogContainer.removeAllViews()
        for (addon in catalog) {
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setBackgroundColor(Color.WHITE)
                setPadding(28, 22, 28, 22)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = 16 }
            }

            val texts = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            texts.addView(TextView(this).apply {
                text = addon.name
                textSize = 15f
                setTypeface(typeface, android.graphics.Typeface.BOLD)
                setTextColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.text_primary))
            })
            texts.addView(TextView(this).apply {
                text = if (isAr) addon.summaryAr else addon.summaryEn
                textSize = 12f
                setTextColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.text_secondary))
            })

            val btn = Button(this).apply {
                text = tr("Install", "تثبيت")
                setBackgroundColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.brand_ember))
                setTextColor(Color.WHITE)
                setOnClickListener { installFromUrl(addon.xpiUrl) }
            }

            card.addView(texts)
            card.addView(btn)
            catalogContainer.addView(card)
        }
    }

    private fun installFromUrl(url: String) {
        ExtensionPromptHelper.attach(this, runtime, isAr)
        Toast.makeText(this, tr("Downloading extension...", "جارٍ تحميل الإضافة..."), Toast.LENGTH_SHORT).show()
        runtime.webExtensionController.install(url).accept(
            { ext ->
                runOnUiThread {
                    val name = ext?.metaData?.name ?: tr("extension", "الإضافة")
                    Toast.makeText(
                        this,
                        tr("Installed $name", "تم تثبيت $name"),
                        Toast.LENGTH_SHORT
                    ).show()
                    refreshInstalled()
                }
            },
            { error ->
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        AlertDialog.Builder(this)
                            .setTitle(tr("Install Failed", "فشل تثبيت الإضافة"))
                            .setMessage(error?.message ?: tr("Unable to install extension.", "تعذر تثبيت الإضافة."))
                            .setPositiveButton(tr("OK", "موافق"), null)
                            .show()
                    }
                }
            }
        )
    }

    private fun refreshInstalled() {
        runtime.webExtensionController.list().accept(
            { list ->
                runOnUiThread { renderInstalled(list ?: emptyList()) }
            },
            {
                runOnUiThread { renderInstalled(emptyList()) }
            }
        )
    }

    private fun renderInstalled(extensions: List<WebExtension>) {
        installedContainer.removeAllViews()
        if (extensions.isEmpty()) {
            installedContainer.addView(TextView(this).apply {
                text = tr("No extensions installed yet.", "لا توجد إضافات مثبتة حتى الآن.")
                textSize = 13f
                setTextColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.text_secondary))
                setPadding(12, 16, 12, 16)
            })
            return
        }

        for (ext in extensions) {
            val isEnabled = (ext.metaData?.disabledFlags ?: 0) == 0
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setBackgroundColor(Color.WHITE)
                setPadding(28, 22, 28, 22)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = 14 }
            }

            val texts = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            texts.addView(TextView(this).apply {
                text = ext.metaData?.name ?: ext.id
                textSize = 14f
                setTypeface(typeface, android.graphics.Typeface.BOLD)
                setTextColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.text_primary))
            })
            texts.addView(TextView(this).apply {
                text = if (isEnabled) tr("Enabled", "مفعّلة") else tr("Disabled", "معطّلة")
                textSize = 12f
                setTextColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.text_secondary))
            })

            val toggleBtn = Button(this).apply {
                text = if (isEnabled) tr("Disable", "تعطيل") else tr("Enable", "تفعيل")
                setOnClickListener {
                    val call = if (isEnabled) {
                        runtime.webExtensionController.disable(ext, WebExtensionController.EnableSource.USER)
                    } else {
                        runtime.webExtensionController.enable(ext, WebExtensionController.EnableSource.USER)
                    }
                    call.accept({ runOnUiThread { refreshInstalled() } }, {})
                }
            }

            val removeBtn = Button(this).apply {
                text = tr("Remove", "حذف")
                setOnClickListener {
                    runtime.webExtensionController.uninstall(ext).accept(
                        { runOnUiThread { refreshInstalled() } },
                        {}
                    )
                }
            }

            row.addView(texts)
            row.addView(toggleBtn)
            row.addView(removeBtn)
            installedContainer.addView(row)
        }
    }
}
