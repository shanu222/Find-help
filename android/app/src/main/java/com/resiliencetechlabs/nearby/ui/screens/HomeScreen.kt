package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.KeyboardArrowDown
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Place
import com.resiliencetechlabs.nearby.data.Repo
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.AllCategoriesSheet
import com.resiliencetechlabs.nearby.ui.components.BannerAd
import com.resiliencetechlabs.nearby.ui.components.CategoryTile
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.components.LocationSheet
import com.resiliencetechlabs.nearby.ui.components.MiniCard
import com.resiliencetechlabs.nearby.ui.components.SectionHeader
import com.resiliencetechlabs.nearby.ui.components.Shimmer
import com.resiliencetechlabs.nearby.ui.go

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(nav: NavHostController) {
    val loc by AppState.location.collectAsState()
    val country by AppState.country.collectAsState()
    val config by AppState.config.collectAsState()
    val viewed by AppState.viewed.collectAsState()
    var showLoc by remember { mutableStateOf(false) }
    var showAll by remember { mutableStateOf(false) }
    var group by remember { mutableStateOf<String?>(null) }
    var near by remember { mutableStateOf<List<Place>?>(null) }
    var refresh by remember { mutableIntStateOf(0) }
    var refreshing by remember { mutableStateOf(false) }
    LaunchedEffect(loc, refresh) {
        val l = loc ?: return@LaunchedEffect
        near = runCatching { Repo.nearby(l.lat, l.lng, radiusKm = 5.0, withMap = false) }.getOrElse { emptyList() }.filter { it.own }.also { AppState.remember(it) }
        refreshing = false
    }
    val scheme = MaterialTheme.colorScheme
    val popular = (config.popular.ifEmpty { country.popular }).filter { Catalog.get(it) != null && !Catalog.isHidden(it) }.take(12)

    Column(Modifier.fillMaxWidth()) {
    PullToRefreshBox(refreshing, { refreshing = true; refresh++; AppState.loadConfig() }, Modifier.weight(1f)) {
        LazyColumn(Modifier.fillMaxWidth(), contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 24.dp)) {
            item {
                Column(Modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(scheme.primaryContainer, scheme.background))).statusBarsPadding().padding(horizontal = 20.dp, vertical = 12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Row(Modifier.weight(1f).clip(MaterialTheme.shapes.small).clickable { showLoc = true }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Outlined.Place, null, tint = scheme.primary, modifier = Modifier.size(20.dp)); Spacer(Modifier.width(4.dp))
                            Column(Modifier.weight(1f, fill = false)) {
                                Text("Your location", fontSize = 11.sp, color = scheme.onSurfaceVariant)
                                Text(loc?.label ?: "Set your location", fontWeight = FontWeight.Bold, maxLines = 1)
                            }
                            Icon(Icons.Outlined.KeyboardArrowDown, null)
                        }
                        Text(country.flag, fontSize = 22.sp)
                    }
                    Spacer(Modifier.height(18.dp))
                    Text(buildAnnotatedString { append(config.heroTitle + " "); withStyle(SpanStyle(color = scheme.primary)) { append(config.heroHighlight) } }, style = MaterialTheme.typography.headlineLarge)
                    Text(config.heroText, color = scheme.onSurfaceVariant, modifier = Modifier.padding(top = 6.dp))
                    Spacer(Modifier.height(16.dp))
                    Row(Modifier.fillMaxWidth().height(54.dp).clip(MaterialTheme.shapes.large).background(scheme.surface).border(1.dp, scheme.outlineVariant, MaterialTheme.shapes.large)
                        .clickable { nav.go(R.SEARCH) }.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.Search, null, tint = scheme.onSurfaceVariant); Spacer(Modifier.width(10.dp))
                        Text("Search plumber, pharmacy, hotel…", color = scheme.onSurfaceVariant)
                    }
                    if (config.feature("aiSearch") && config.aiSearch) {
                        Spacer(Modifier.height(10.dp))
                        Row(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.large).background(scheme.primary).clickable { nav.go(R.HELP) }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text("🤖", fontSize = 26.sp); Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text("Not sure who to call?", color = scheme.onPrimary, fontWeight = FontWeight.Bold)
                                Text("Describe the problem or snap a photo", color = scheme.onPrimary.copy(alpha = 0.85f), fontSize = 13.sp)
                            }
                            Text("→", color = scheme.onPrimary, fontSize = 22.sp)
                        }
                    }
                }
            }
            if (loc == null) item {
                EmptyState("📍", "Where are you?", "Set your location to see what's around you.", "Set location", { showLoc = true }, Modifier.padding(20.dp))
            }
            item {
                Column(Modifier.padding(horizontal = 20.dp)) {
                    SectionHeader("Popular near you", "See all") { showAll = true }
                    val rows = popular.chunked(4)
                    rows.forEach { r ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 8.dp)) {
                            r.forEach { id -> CategoryTile(Catalog.icon(id), Catalog.name(id, country), Modifier.weight(1f)) { nav.go(R.results(id)) } }
                            repeat(4 - r.size) { Spacer(Modifier.weight(1f)) }
                        }
                    }
                }
            }
            item {
                Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AssistChip({ nav.go(R.results("", open = true)) }, { Text("🟢 Open now") })
                    if (config.feature("workers")) AssistChip({ nav.go(R.results("", worker = true)) }, { Text("🛵 Comes to you") })
                    if (config.feature("requests")) AssistChip({ nav.go(R.requests()) }, { Text("📣 Ask pros for quotes") })
                }
            }
            item {
                Column(Modifier.padding(horizontal = 20.dp)) {
                    SectionHeader("Browse by type")
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Catalog.groups.filter { Catalog.inGroup(it.id).isNotEmpty() }.forEach { g ->
                            val sel = group == g.id
                            Box(Modifier.clip(MaterialTheme.shapes.medium).background(if (sel) scheme.primary else scheme.surfaceVariant).clickable { group = if (sel) null else g.id }.padding(horizontal = 14.dp, vertical = 10.dp)) {
                                Text("${g.icon} ${g.name}", color = if (sel) scheme.onPrimary else scheme.onSurface, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            }
                        }
                    }
                    group?.let { g ->
                        Spacer(Modifier.height(10.dp))
                        Catalog.inGroup(g).chunked(4).forEach { r ->
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 8.dp)) {
                                r.forEach { c -> CategoryTile(Catalog.icon(c.id), Catalog.name(c.id, country), Modifier.weight(1f)) { nav.go(R.results(c.id)) } }
                                repeat(4 - r.size) { Spacer(Modifier.weight(1f)) }
                            }
                        }
                    }
                }
            }
            if (loc != null) item {
                SectionHeaderPadded("On ${config.appName} near you")
                when {
                    near == null -> Row(Modifier.padding(horizontal = 20.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) { repeat(2) { Shimmer(170.dp, Modifier.width(158.dp)) } }
                    near!!.isEmpty() -> Row(Modifier.padding(horizontal = 20.dp).fillMaxWidth().clip(MaterialTheme.shapes.large).background(scheme.surfaceVariant).clickable { nav.go(R.add()) }.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("🏪", fontSize = 28.sp); Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) { Text("Be the first here", fontWeight = FontWeight.Bold); Text("List your shop or service for free.", fontSize = 13.sp, color = scheme.onSurfaceVariant) }
                    }
                    else -> LazyRow(contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 20.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(near!!.take(12), key = { it.id }) { p -> MiniCard(p) { nav.go(R.place(p.id)) } }
                    }
                }
            }
            if (viewed.isNotEmpty()) item {
                SectionHeaderPadded("Recently viewed")
                LazyRow(contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 20.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    items(viewed, key = { "v" + it.id }) { p -> MiniCard(p) { AppState.remember(listOf(p)); nav.go(R.place(p.id)) } }
                }
            }
        }
    }
    BannerAd()
    }
    if (showLoc) LocationSheet { showLoc = false }
    if (showAll) AllCategoriesSheet({ showAll = false }) { showAll = false; nav.go(R.results(it)) }
}

@Composable
private fun SectionHeaderPadded(t: String) = Column(Modifier.padding(horizontal = 20.dp)) { SectionHeader(t) }
