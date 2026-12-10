package com.resiliencetechlabs.nearby

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.resiliencetechlabs.nearby.ui.components.Ads
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.ui.NearbyRoot
import com.resiliencetechlabs.nearby.ui.theme.NearbyTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        splash.setKeepOnScreenCondition { !AppState.ready.value }
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.auto(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT))
        val deepLink = intent?.data?.toString()
        // Ads start once the admin settings have loaded (and again if the admin turns them on later).
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                AppState.ready.combine(AppState.config) { r, c -> r && c.adsOn }.collect { on -> if (on) Ads.start(this@MainActivity) }
            }
        }
        // Admin changes reach the app within a minute while it's open, and at once when it comes back.
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.RESUMED) { while (true) { AppState.loadConfig(); delay(60_000) } }
        }
        setContent {
            val config by AppState.config.collectAsState()
            val theme by AppState.theme.collectAsState()
            NearbyTheme(brand = config.brandColor, theme = theme) { NearbyRoot(deepLink) }
        }
    }
}
