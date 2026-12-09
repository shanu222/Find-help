package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Place
import com.resiliencetechlabs.nearby.data.Repo
import com.resiliencetechlabs.nearby.data.distanceKm
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.components.LocationSheet
import com.resiliencetechlabs.nearby.ui.components.MapHandle
import com.resiliencetechlabs.nearby.ui.components.MiniCard
import com.resiliencetechlabs.nearby.ui.components.OsmMap
import com.resiliencetechlabs.nearby.ui.components.rememberLocate
import com.resiliencetechlabs.nearby.ui.go

@Composable
fun MapScreen(nav: NavHostController) {
    val loc by AppState.location.collectAsState()
    val country by AppState.country.collectAsState()
    val config by AppState.config.collectAsState()
    var cat by rememberSaveable { mutableStateOf<String?>(null) }
    var center by remember { mutableStateOf(loc?.let { it.lat to it.lng }) }
    var searched by remember { mutableStateOf(center) }
    var places by remember { mutableStateOf<List<Place>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var picked by remember { mutableStateOf<Place?>(null) }
    var showLoc by remember { mutableStateOf(false) }
    var tick by remember { mutableIntStateOf(0) }
    val handle = remember { MapHandle() }
    val locate = rememberLocate { ok -> if (ok) AppState.location.value?.let { handle.center(it.lat, it.lng, 15.0) } }
    val chips = (config.popular.ifEmpty { country.popular }).filter { Catalog[it] != null && !Catalog.isHidden(it) }.take(10)

    LaunchedEffect(searched, cat, tick) {
        val c = searched ?: return@LaunchedEffect
        busy = true
        places = runCatching { Repo.nearby(c.first, c.second, cat = cat, radiusKm = 5.0) }.getOrElse { AppState.toast(it.message ?: ""); emptyList() }
        busy = false
    }
    if (loc == null) { EmptyState("🗺️", "Set your location", "We'll show places around you on the map.", "Set location", { showLoc = true }); if (showLoc) LocationSheet { showLoc = false }; return }
    val moved = center != null && searched != null && distanceKm(center!!.first, center!!.second, searched!!.first, searched!!.second) > 0.8

    Box(Modifier.fillMaxSize()) {
        OsmMap(Modifier.fillMaxSize(), loc!!.lat, loc!!.lng, 14.5, places, me = loc, brand = MaterialTheme.colorScheme.primary, handle = handle,
            onPlace = { picked = it }, onMoved = { la, ln -> center = la to ln })
        Column(Modifier.statusBarsPadding().padding(top = 8.dp)) {
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val colors = FilterChipDefaults.filterChipColors(containerColor = MaterialTheme.colorScheme.surface)
                FilterChip(cat == null, { cat = null }, { Text("All") }, colors = colors)
                chips.forEach { id -> FilterChip(cat == id, { cat = if (cat == id) null else id }, { Text("${Catalog.icon(id)} ${Catalog.name(id, country)}") }, colors = colors) }
            }
            AnimatedVisibility(moved || busy, Modifier.align(Alignment.CenterHorizontally).padding(top = 8.dp)) {
                ExtendedFloatingActionButton(onClick = { if (!busy) { searched = center; tick++ } }, containerColor = MaterialTheme.colorScheme.surface) {
                    if (busy) { CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp); Text("  Loading…") } else Text("🔄  Search this area")
                }
            }
        }
        FloatingActionButton({ locate() }, Modifier.align(Alignment.BottomEnd).padding(16.dp).padding(bottom = if (picked != null) 210.dp else 0.dp), containerColor = MaterialTheme.colorScheme.surface) {
            Icon(Icons.Outlined.MyLocation, "My location", tint = MaterialTheme.colorScheme.primary)
        }
        picked?.let { p ->
            Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(16.dp)) {
                Box(Modifier.background(MaterialTheme.colorScheme.surface, MaterialTheme.shapes.large)) { MiniCard(p) { nav.go(R.place(p.id)) } }
            }
        }
    }
}
