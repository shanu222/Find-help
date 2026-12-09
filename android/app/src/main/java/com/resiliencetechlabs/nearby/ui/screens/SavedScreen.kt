package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.distanceKm
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.components.PlaceCard
import com.resiliencetechlabs.nearby.ui.go

@Composable
fun SavedScreen(nav: NavHostController) {
    val saved by AppState.saved.collectAsState()
    val loc by AppState.location.collectAsState()
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        Text("Saved", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(start = 20.dp, top = 16.dp, bottom = 8.dp))
        if (saved.isEmpty()) EmptyState("🔖", "Nothing saved yet", "Tap the bookmark on any place to keep it here — handy for your plumber, doctor or favourite café.", "Explore", { nav.go(R.HOME) })
        else LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            items(saved, key = { it.id }) { p0 ->
                val p = loc?.let { p0.copy(distance = distanceKm(it.lat, it.lng, p0.lat, p0.lng)) } ?: p0
                PlaceCard(p) { AppState.remember(listOf(p)); nav.go(R.place(p.id)) }
            }
        }
    }
}
