package com.resiliencetechlabs.nearby

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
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
        setContent {
            val config by AppState.config.collectAsState()
            val theme by AppState.theme.collectAsState()
            NearbyTheme(brand = config.brandColor, theme = theme) { NearbyRoot(deepLink) }
        }
    }
}
