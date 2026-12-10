import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

// Server addresses and signing come from android/local.properties, environment variables (CI) or defaults.
val props = Properties().apply { rootProject.file("local.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) } }
fun cfg(name: String, default: String = "") = System.getenv(name) ?: props.getProperty(name) ?: default

android {
    namespace = "com.resiliencetechlabs.nearby"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.resiliencetechlabs.nearby"
        minSdk = 24
        targetSdk = 36
        versionCode = cfg("VERSION_CODE", "1").toInt()
        versionName = cfg("VERSION_NAME", "1.0.0")
        buildConfigField("String", "API_URL", "\"${cfg("API_URL", "https://find-help-production.up.railway.app")}\"")
        buildConfigField("String", "WEB_URL", "\"${cfg("PUBLIC_URL", "https://find-help-delta.vercel.app")}\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"${cfg("GOOGLE_WEB_CLIENT_ID", "202186714147-evkfc235tcp5onkbkcecrpfq8clbddrs.apps.googleusercontent.com")}\"")
        vectorDrawables { useSupportLibrary = true }
    }

    signingConfigs {
        create("release") {
            val ks = cfg("KEYSTORE_FILE")
            if (ks.isNotEmpty() && file(ks).exists()) {
                storeFile = file(ks)
                storePassword = cfg("KEYSTORE_PASSWORD")
                keyAlias = cfg("KEY_ALIAS", "nearby")
                keyPassword = cfg("KEY_PASSWORD", cfg("KEYSTORE_PASSWORD"))
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            val rel = signingConfigs.getByName("release")
            if (rel.storeFile != null) signingConfig = rel
        }
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    packaging { resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" } }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime)
    implementation(libs.androidx.lifecycle.viewmodel)
    implementation(libs.androidx.navigation.compose)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.material3)
    implementation(libs.compose.material.icons)
    implementation(libs.compose.animation)
    debugImplementation(libs.compose.ui.tooling)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.coroutines.play)
    implementation(libs.okhttp)
    implementation(libs.coil.compose)
    implementation(libs.osmdroid)
    implementation(libs.play.location)
    implementation(libs.datastore)
    implementation(libs.splashscreen)
    implementation(libs.exifinterface)
    implementation(libs.libphonenumber)
    implementation(libs.credentials)
    implementation(libs.credentials.play)
    implementation(libs.googleid)
    implementation(libs.play.ads)
    implementation(libs.ump)
}
