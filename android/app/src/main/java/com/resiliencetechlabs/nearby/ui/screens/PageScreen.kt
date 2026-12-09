package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.resiliencetechlabs.nearby.data.AppState

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PageScreen(nav: NavHostController, which: String) {
    val config by AppState.config.collectAsState()
    val title = when (which) { "privacy" -> "Privacy policy"; "terms" -> "Terms of use"; else -> "About ${config.appName}" }
    val text = config.page(which).ifBlank {
        when (which) {
            "privacy" -> "We keep only what we need to run ${config.appName}: your account details, the listings you add and the reviews you write. Your location is used on your phone to show nearby places and is not stored on our servers unless you post a listing or a job. Contact ${config.contactEmail} to get or delete your data."
            "terms" -> "Use ${config.appName} respectfully. Only list real businesses and services you are allowed to represent. We may remove listings or reviews that are fake, offensive or unsafe."
            else -> "${config.appName} helps you find shops, services and skilled workers near you — and helps local businesses get found. Made by Resilience Technologies Labs."
        }
    }
    Column(Modifier.fillMaxSize()) {
        TopAppBar(title = { Text(title) }, navigationIcon = { IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") } })
        Text(text, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.verticalScroll(rememberScrollState()).padding(20.dp))
    }
}
