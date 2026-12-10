package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.List
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Place
import com.resiliencetechlabs.nearby.data.Repo
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.components.LoadingList
import com.resiliencetechlabs.nearby.ui.components.LocationSheet
import com.resiliencetechlabs.nearby.ui.components.MiniCard
import com.resiliencetechlabs.nearby.ui.components.NativeAdCard
import com.resiliencetechlabs.nearby.ui.components.OsmMap
import com.resiliencetechlabs.nearby.ui.components.PlaceCard
import com.resiliencetechlabs.nearby.ui.components.statusOf
import com.resiliencetechlabs.nearby.ui.go

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ResultsScreen(nav: NavHostController, cat0: String?, q: String?, open0: Boolean, worker0: Boolean) {
    val cat = cat0?.takeIf { it.isNotBlank() }
    val loc by AppState.location.collectAsState()
    val country by AppState.country.collectAsState()
    val config by AppState.config.collectAsState()
    val steps = AppState.radiusSteps()
    var radius by rememberSaveable { mutableStateOf(steps[2].first) }
    var openNow by rememberSaveable { mutableStateOf(open0) }
    var worker by rememberSaveable { mutableStateOf(worker0) }
    var verified by rememberSaveable { mutableStateOf(false) }
    var byRating by rememberSaveable { mutableStateOf(false) }
    var showMap by rememberSaveable { mutableStateOf(false) }
    var showLoc by remember { mutableStateOf(false) }
    var all by remember { mutableStateOf<List<Place>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var refresh by remember { mutableIntStateOf(0) }
    var refreshing by remember { mutableStateOf(false) }
    var picked by remember { mutableStateOf<Place?>(null) }

    val title = when { cat != null -> "${Catalog.icon(cat)} ${Catalog.name(cat, country)}"; !q.isNullOrBlank() -> "“$q”"; openNow -> "Open now"; worker -> "Comes to you"; else -> "Near you" }

    LaunchedEffect(loc, radius, refresh) {
        val l = loc ?: return@LaunchedEffect
        error = null; if (!refreshing) all = null
        runCatching {
            if (!q.isNullOrBlank()) {
                val best = Catalog.match(q, country).firstOrNull()
                val byName = Repo.nearby(l.lat, l.lng, q = q, radiusKm = radius)
                val byCat = best?.let { Repo.nearby(l.lat, l.lng, cat = it.id, radiusKm = radius) } ?: emptyList()
                (byName + byCat.filter { c -> byName.none { it.id == c.id } }).sortedBy { it.distance ?: 99.0 }
            } else Repo.nearby(l.lat, l.lng, cat = cat, radiusKm = radius)
        }.onSuccess { all = it }.onFailure { error = it.message; all = emptyList() }
        refreshing = false
    }
    val list = all?.filter { p ->
        (!openNow || statusOf(p).open == true) && (!worker || p.isWorker) && (!verified || p.verified)
    }?.let { if (byRating) it.sortedByDescending { p -> (p.rating ?: 0.0) * minOf(p.reviews, 20) } else it }

    Column(Modifier.fillMaxSize()) {
        CenterAlignedTopAppBar(
            title = { Text(title, maxLines = 1, fontWeight = FontWeight.Bold) },
            navigationIcon = { IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") } },
            actions = {
                IconButton({ nav.go(R.SEARCH) }) { Icon(Icons.Outlined.Search, "Search") }
                IconButton({ showMap = !showMap }) { Icon(if (showMap) Icons.AutoMirrored.Outlined.List else Icons.Outlined.Map, if (showMap) "List" else "Map") }
            },
        )
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            steps.forEach { (km, label) -> FilterChip(radius == km, { radius = km }, { Text(label) }) }
            FilterChip(openNow, { openNow = !openNow }, { Text("Open now") })
            if (config.feature("workers")) FilterChip(worker, { worker = !worker }, { Text("Comes to you") })
            FilterChip(verified, { verified = !verified }, { Text("Verified") })
            FilterChip(byRating, { byRating = !byRating }, { Text("Top rated") })
        }
        Text(loc?.let { "Near ${it.label}" + (list?.let { l -> " · ${l.size} found" } ?: "") } ?: "", fontSize = 12.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 6.dp), maxLines = 1)
        when {
            loc == null -> EmptyState("📍", "Set your location", "We need to know where you are to show what's near you.", "Set location", { showLoc = true })
            showMap -> Box(Modifier.fillMaxSize()) {
                OsmMap(Modifier.fillMaxSize(), loc!!.lat, loc!!.lng, zoom = if (radius <= 3) 14.0 else 12.5, places = list ?: emptyList(), me = loc, radiusKm = radius,
                    brand = MaterialTheme.colorScheme.primary, onPlace = { picked = it })
                picked?.let { p -> Box(Modifier.align(Alignment.BottomCenter).padding(16.dp)) { MiniCard(p) { nav.go(R.place(p.id)) } } }
            }
            else -> PullToRefreshBox(refreshing, { refreshing = true; refresh++ }, Modifier.fillMaxSize()) {
                when {
                    list == null -> Box(Modifier.padding(16.dp)) { LoadingList() }
                    list.isEmpty() -> LazyColumn { item {
                        EmptyState(if (error != null) "📡" else "🔍", if (error != null) "Couldn't load" else "Nothing found here",
                            error ?: if (Repo.mapBusy) "The map service is busy right now. Pull down to try again in a moment." else "Try a bigger distance, remove filters, or ask the pros directly.",
                            if (error != null) "Try again" else if (radius < steps.last().first) "Search wider" else "Ask pros for quotes",
                            { if (error != null) refresh++ else if (radius < steps.last().first) radius = steps.last().first else nav.go(R.requests("new")) })
                    } }
                    else -> LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        val every = config.adNativeEvery
                        list.forEachIndexed { i, p ->
                            item(key = p.id) { PlaceCard(p) { nav.go(R.place(p.id)) } }
                            if (every > 0 && (i + 1) % every == 0 && i < list.lastIndex) item(key = "ad-$i") { NativeAdCard(i / every) }
                        }
                        if (cat != null && config.feature("requests")) item {
                            Column(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                Text("Want quotes instead?", fontWeight = FontWeight.Bold)
                                androidx.compose.material3.TextButton({ nav.go(R.requests("new:$cat")) }) { Text("Post a job — pros nearby will reply") }
                            }
                        }
                        item { Spacer(Modifier.height(24.dp)) }
                    }
                }
            }
        }
    }
    if (showLoc) LocationSheet { showLoc = false }
}
