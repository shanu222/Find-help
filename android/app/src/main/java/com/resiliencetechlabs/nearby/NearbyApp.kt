package com.resiliencetechlabs.nearby

import android.app.Application
import com.resiliencetechlabs.nearby.data.AppState
import org.osmdroid.config.Configuration

class NearbyApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Configuration.getInstance().apply {
            userAgentValue = "Nearby-Android/${BuildConfig.VERSION_NAME} ($packageName)"
            osmdroidBasePath = cacheDir.resolve("osmdroid"); osmdroidTileCache = cacheDir.resolve("osmdroid/tiles")
            tileFileSystemCacheMaxBytes = 120L * 1024 * 1024
        }
        AppState.init(this)
    }
}
