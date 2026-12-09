package com.resiliencetechlabs.nearby.ui

import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material.icons.outlined.PersonOutline
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.ui.components.Actions
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.screens.AccountScreen
import com.resiliencetechlabs.nearby.ui.screens.AddListingScreen
import com.resiliencetechlabs.nearby.ui.screens.AuthScreen
import com.resiliencetechlabs.nearby.ui.screens.HelpScreen
import com.resiliencetechlabs.nearby.ui.screens.HomeScreen
import com.resiliencetechlabs.nearby.ui.screens.MapScreen
import com.resiliencetechlabs.nearby.ui.screens.OnboardingScreen
import com.resiliencetechlabs.nearby.ui.screens.PageScreen
import com.resiliencetechlabs.nearby.ui.screens.PlaceScreen
import com.resiliencetechlabs.nearby.ui.screens.RequestsScreen
import com.resiliencetechlabs.nearby.ui.screens.ResultsScreen
import com.resiliencetechlabs.nearby.ui.screens.SavedScreen
import com.resiliencetechlabs.nearby.ui.screens.SearchScreen

/** Routes, in one place. */
object R {
    const val HOME = "home"; const val MAP = "map"; const val SAVED = "saved"; const val ACCOUNT = "account"
    fun results(cat: String, open: Boolean = false, worker: Boolean = false) = "results?cat=${Uri.encode(cat)}&open=$open&worker=$worker"
    fun query(q: String) = "results?q=${Uri.encode(q)}"
    fun place(id: String) = "place/${Uri.encode(id)}"
    fun add(edit: String? = null) = if (edit == null) "add" else "add?edit=$edit"
    fun requests(tab: String = "mine") = "requests?tab=$tab"
    fun page(which: String) = "page/$which"
    fun auth(title: String = "") = "auth?title=${Uri.encode(title)}"
    const val SEARCH = "search"; const val HELP = "help"
}

fun NavHostController.go(route: String) = navigate(route) { launchSingleTop = true }

@Composable
fun NearbyRoot(deepLink: String?) {
    val onboarded by AppState.onboarded.collectAsState()
    val ready by AppState.ready.collectAsState()
    if (!ready) return
    if (!onboarded) { OnboardingScreen(); return }
    val nav = rememberNavController()
    val snack = remember { SnackbarHostState() }
    val msg by AppState.messages.collectAsState()
    LaunchedEffect(msg) { msg?.let { snack.showSnackbar(it); AppState.messages.value = null } }
    LaunchedEffect(deepLink) { // https://…/#/p/123 opens that listing
        Regex("#/p/(\\d+)").find(deepLink ?: "")?.groupValues?.get(1)?.let { nav.go(R.place(it)) }
    }
    val config by AppState.config.collectAsState()
    val user by AppState.user.collectAsState()
    val counts by AppState.counts.collectAsState()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route ?: R.HOME
    val tabs = listOf(R.HOME, R.MAP, R.SAVED, R.ACCOUNT)
    val showBar = route in tabs
    var bannerClosed by rememberSaveable { mutableStateOf("") }
    val ctx = LocalContext.current

    if (config.maintenance && user?.isAdmin != true) {
        Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), contentAlignment = Alignment.Center) {
            EmptyState("🛠️", "We'll be right back", config.maintenanceText, "Try again", { AppState.loadConfig() })
        }
        return
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snack) },
        bottomBar = {
            AnimatedVisibility(showBar, enter = slideInVertically { it } + fadeIn(), exit = slideOutVertically { it } + fadeOut()) {
                NavigationBar(containerColor = MaterialTheme.colorScheme.surface, tonalElevation = 0.dp) {
                    fun tab(r: String) { nav.navigate(r) { popUpTo(R.HOME) { saveState = true }; launchSingleTop = true; restoreState = true } }
                    NavigationBarItem(route == R.HOME, { tab(R.HOME) }, { Icon(if (route == R.HOME) Icons.Filled.Explore else Icons.Outlined.Explore, null) }, label = { Text("Explore") })
                    NavigationBarItem(route == R.MAP, { tab(R.MAP) }, { Icon(if (route == R.MAP) Icons.Filled.Map else Icons.Outlined.Map, null) }, label = { Text("Map") })
                    NavigationBarItem(false, { nav.go(R.add()) }, {
                        Box(Modifier.size(44.dp).background(MaterialTheme.colorScheme.primary, MaterialTheme.shapes.medium), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Add, "List your business", tint = MaterialTheme.colorScheme.onPrimary) }
                    }, label = { Text("Add") })
                    NavigationBarItem(route == R.SAVED, { tab(R.SAVED) }, { Icon(if (route == R.SAVED) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder, null) }, label = { Text("Saved") })
                    NavigationBarItem(route == R.ACCOUNT, { tab(R.ACCOUNT) }, {
                        val n = counts.first + counts.second
                        BadgedBox(badge = { if (n > 0) androidx.compose.material3.Badge { Text(if (n > 9) "9+" else "$n") } }) { Icon(if (route == R.ACCOUNT) Icons.Filled.Person else Icons.Outlined.PersonOutline, null) }
                    }, label = { Text("Account") })
                }
            }
        },
    ) { pad ->
        Column(Modifier.fillMaxSize().padding(bottom = pad.calculateBottomPadding())) {
            if (config.bannerOn && bannerClosed != config.bannerText && showBar) {
                Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.primaryContainer).statusBarsPadding()
                    .clickable(enabled = config.bannerLink.isNotBlank()) { val l = config.bannerLink; if (l.startsWith("http")) Actions.open(ctx, l) else Regex("#/c/([\\w-]+)").find(l)?.groupValues?.get(1)?.let { nav.go(R.results(it)) } }
                    .padding(start = 16.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(config.bannerText, Modifier.weight(1f).padding(vertical = 10.dp), color = MaterialTheme.colorScheme.onPrimaryContainer, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    IconButton({ bannerClosed = config.bannerText }) { Icon(Icons.Outlined.Close, "Close", tint = MaterialTheme.colorScheme.onPrimaryContainer) }
                }
            }
            NavHost(nav, startDestination = R.HOME, modifier = Modifier.weight(1f),
                enterTransition = { if (targetState.destination.route in tabs) fadeIn(tween(180)) else slideInHorizontally(tween(260)) { it / 3 } + fadeIn(tween(260)) },
                exitTransition = { fadeOut(tween(160)) },
                popEnterTransition = { fadeIn(tween(200)) },
                popExitTransition = { if (initialState.destination.route in tabs) fadeOut(tween(160)) else slideOutHorizontally(tween(240)) { it / 3 } + fadeOut(tween(240)) },
            ) {
                composable(R.HOME) { HomeScreen(nav) }
                composable(R.MAP) { MapScreen(nav) }
                composable(R.SAVED) { SavedScreen(nav) }
                composable(R.ACCOUNT) { AccountScreen(nav) }
                composable(R.SEARCH) { SearchScreen(nav) }
                composable("help?q={q}", arguments = listOf(navArgument("q") { type = NavType.StringType; nullable = true; defaultValue = null })) { e -> HelpScreen(nav, e.arguments?.getString("q")) }
                composable("results?cat={cat}&q={q}&open={open}&worker={worker}", arguments = listOf(
                    navArgument("cat") { type = NavType.StringType; nullable = true; defaultValue = null },
                    navArgument("q") { type = NavType.StringType; nullable = true; defaultValue = null },
                    navArgument("open") { type = NavType.BoolType; defaultValue = false },
                    navArgument("worker") { type = NavType.BoolType; defaultValue = false },
                )) { e -> val a = e.arguments!!; ResultsScreen(nav, a.getString("cat"), a.getString("q"), a.getBoolean("open"), a.getBoolean("worker")) }
                composable("place/{id}") { e -> PlaceScreen(nav, Uri.decode(e.arguments?.getString("id") ?: "")) }
                composable("add?edit={edit}", arguments = listOf(navArgument("edit") { type = NavType.StringType; nullable = true; defaultValue = null })) { e -> AddListingScreen(nav, e.arguments?.getString("edit")) }
                composable("requests?tab={tab}", arguments = listOf(navArgument("tab") { defaultValue = "mine" })) { e -> RequestsScreen(nav, e.arguments?.getString("tab") ?: "mine") }
                composable("page/{which}") { e -> PageScreen(nav, e.arguments?.getString("which") ?: "about") }
                composable("auth?title={title}", arguments = listOf(navArgument("title") { defaultValue = "" })) { e -> AuthScreen(nav, e.arguments?.getString("title").orEmpty()) }
            }
        }
    }
}

