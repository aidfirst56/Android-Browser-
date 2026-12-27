package com.arabdev.foxstream

import android.graphics.Color
import android.os.Bundle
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
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.WebExtension
import org.mozilla.geckoview.WebExtensionController

data class CatalogAddon(
    val name: String,
    val summary: String,
    val xpiUrl: String
)

class ExtensionsActivity : AppCompatActivity() {

    private lateinit var runtime: GeckoRuntime
    private lateinit var installedContainer: LinearLayout
    private lateinit var catalogContainer: LinearLayout

    private val catalog = listOf(
        CatalogAddon(
            name = "uBlock Origin",
            summary = "حجب الإعلانات وأدوات التتبع لتسريع التصفح",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/ublock-origin/latest.xpi"
        ),
        CatalogAddon(
            name = "Dark Reader",
            summary = "تحويل مواقع الويب إلى الوضع الداكن",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/darkreader/latest.xpi"
        ),
        CatalogAddon(
            name = "Privacy Badger",
            summary = "حظر المتتبعات المخفية تلقائياً",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/privacy-badger17/latest.xpi"
        ),
        CatalogAddon(
            name = "SponsorBlock",
            summary = "تخطي المقاطع الدعائية داخل الفيديو تلقائياً",
            xpiUrl = "https://addons.mozilla.org/firefox/downloads/latest/sponsorblock/latest.xpi"
        )
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_extensions)

        val root = findViewById<LinearLayout>(R.id.extRoot)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        runtime = GeckoRuntimeProvider.get(this)
        installedContainer = findViewById(R.id.extInstalledContainer)
        catalogContainer = findViewById(R.id.extCatalogContainer)

        val urlInput = findViewById<EditText>(R.id.extUrlInput)
        val installBtn = findViewById<Button>(R.id.extInstallBtn)
        findViewById<ImageButton>(R.id.extBackBtn).setOnClickListener { finish() }

        installBtn.setOnClickListener {
            val url = urlInput.text.toString().trim()
            if (url.startsWith("http")) {
                installFromUrl(url)
                urlInput.setText("")
            } else {
                Toast.makeText(this, "أدخل رابط إضافة صحيحاً", Toast.LENGTH_SHORT).show()
            }
        }

        renderCatalog()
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
                text = addon.summary
                textSize = 12f
                setTextColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.text_secondary))
            })

            val btn = Button(this).apply {
                text = "تثبيت"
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
        Toast.makeText(this, "جارٍ تثبيت الإضافة...", Toast.LENGTH_SHORT).show()
        runtime.webExtensionController.install(url).accept(
            { ext ->
                runOnUiThread {
                    Toast.makeText(
                        this,
                        "تم تثبيت ${ext?.metaData?.name ?: "الإضافة"}",
                        Toast.LENGTH_SHORT
                    ).show()
                    refreshInstalled()
                }
            },
            { error ->
                runOnUiThread {
                    Toast.makeText(
                        this,
                        "فشل التثبيت: ${error?.message ?: "خطأ"}",
                        Toast.LENGTH_LONG
                    ).show()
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
                text = "لا توجد إضافات مثبتة حتى الآن."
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
                text = if (isEnabled) "مفعّلة" else "معطّلة"
                textSize = 12f
                setTextColor(ContextCompat.getColor(this@ExtensionsActivity, R.color.text_secondary))
            })

            val toggleBtn = Button(this).apply {
                text = if (isEnabled) "تعطيل" else "تفعيل"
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
                text = "حذف"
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
