package com.resiliencetechlabs.nearby.ui.screens

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SecondaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.navigation.NavHostController
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.resiliencetechlabs.nearby.BuildConfig
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Phone
import com.resiliencetechlabs.nearby.data.Repo
import kotlinx.coroutines.launch

/** Asks Android for a Google account and returns its ID token (null if the user cancelled). */
suspend fun googleIdToken(ctx: Context): String? {
    val opt = GetSignInWithGoogleOption.Builder(BuildConfig.GOOGLE_WEB_CLIENT_ID).build()
    val req = GetCredentialRequest.Builder().addCredentialOption(opt).build()
    return try {
        val c = CredentialManager.create(ctx).getCredential(ctx, req).credential
        if (c is CustomCredential && c.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) GoogleIdTokenCredential.createFrom(c.data).idToken
        else throw IllegalStateException("Google sign-in returned an unexpected answer.")
    } catch (e: GetCredentialCancellationException) { null }
}

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun AuthScreen(nav: NavHostController, title: String, onDone: (() -> Unit)? = null) {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope()
    val config by AppState.config.collectAsState()
    val user by AppState.user.collectAsState()
    var mode by remember { mutableStateOf("in") } // in, up, reset, verify
    var name by remember { mutableStateOf("") }; var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }; var phone by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }; var codeSent by remember { mutableStateOf(false) }
    var showPw by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }; var error by remember { mutableStateOf<String?>(null) }
    val done = onDone ?: { nav.popBackStack(); Unit }

    LaunchedEffect(user) { if (user != null && mode != "verify") { if (AppState.needsVerify()) mode = "verify" else done() } }

    fun run(block: suspend () -> Unit) { if (busy) return; busy = true; error = null
        scope.launch { runCatching { block() }.onFailure { error = it.message ?: "Something went wrong." }; busy = false } }

    Column(Modifier.fillMaxSize().statusBarsPadding().imePadding().verticalScroll(rememberScrollState())) {
        if (onDone == null) IconButton({ nav.popBackStack() }, Modifier.padding(8.dp)) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") }
        Column(Modifier.padding(horizontal = 24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(when (mode) { "up" -> "Create your account"; "reset" -> "Reset password"; "verify" -> "Check your email"; else -> "Welcome back" }, style = MaterialTheme.typography.headlineMedium)
            Text(when (mode) {
                "verify" -> "We sent a 6-digit code to ${user?.email ?: "your email"}. Enter it below."
                "reset" -> "We'll email you a code to set a new password."
                else -> title.ifBlank { "Sign in to list your business, write reviews and get quotes from pros." }
            }, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (mode == "in" || mode == "up") SecondaryTabRow(if (mode == "in") 0 else 1) {
                Tab(mode == "in", { mode = "in"; error = null }, text = { Text("Sign in") })
                Tab(mode == "up", { mode = "up"; error = null }, text = { Text("Create account") })
            }
            when (mode) {
                "verify" -> {
                    OutlinedTextField(code, { code = it.filter(Char::isDigit).take(6) }, Modifier.fillMaxWidth(), label = { Text("6-digit code") }, singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), textStyle = MaterialTheme.typography.headlineSmall.copy(textAlign = TextAlign.Center, letterSpacing = 8.sp))
                    Primary("Verify", busy, code.length == 6) { run { Repo.verify(code); AppState.toast("Email verified ✓"); done() } }
                    Row { TextButton({ run { Repo.sendVerifyCode(); AppState.toast("New code sent") } }) { Text("Send a new code") }
                        TextButton({ done() }) { Text("Later") } }
                }
                "reset" -> {
                    Field(email, { email = it }, "Email", KeyboardType.Email)
                    if (codeSent) {
                        Field(code, { code = it.filter(Char::isDigit).take(6) }, "Code from email", KeyboardType.NumberPassword)
                        PasswordField(password, { password = it }, "New password", showPw) { showPw = !showPw }
                        Primary("Set new password", busy, code.length == 6 && password.length >= 8) { run { Repo.reset(email.trim(), code, password); AppState.toast("Password changed") } }
                    } else Primary("Email me a code", busy, email.contains("@")) { run { Repo.sendReset(email.trim()); codeSent = true } }
                    TextButton({ mode = "in" }) { Text("Back to sign in") }
                }
                else -> {
                    if (mode == "up") Field(name, { name = it }, "Your name", KeyboardType.Text)
                    Field(email, { email = it }, "Email", KeyboardType.Email)
                    PasswordField(password, { password = it }, if (mode == "up") "Password (8+ characters)" else "Password", showPw) { showPw = !showPw }
                    if (mode == "up") Field(phone, { phone = it }, "Phone (optional) e.g. ${Phone.example(AppState.country.value.cc)}", KeyboardType.Phone)
                    if (mode == "in") Primary("Sign in", busy, email.contains("@") && password.isNotEmpty()) { run { Repo.login(email.trim(), password) } }
                    else Primary("Create account", busy, name.trim().length >= 2 && email.contains("@") && password.length >= 8) {
                        run { val (_, sent) = Repo.register(name.trim(), email.trim(), password, phone.trim()); if (sent || AppState.needsVerify()) mode = "verify" }
                    }
                    if (mode == "in" && config.canReset) TextButton({ mode = "reset"; codeSent = false }) { Text("Forgot password?") }
                    if (config.googleSignIn && BuildConfig.GOOGLE_WEB_CLIENT_ID.isNotBlank()) {
                        Row(verticalAlignment = Alignment.CenterVertically) { HorizontalDivider(Modifier.weight(1f)); Text("  or  ", color = MaterialTheme.colorScheme.onSurfaceVariant); HorizontalDivider(Modifier.weight(1f)) }
                        OutlinedButton({ run { googleIdToken(ctx)?.let { Repo.googleLogin(it) } } }, Modifier.fillMaxWidth().height(52.dp), enabled = !busy) {
                            Text("G", fontWeight = FontWeight.Black, fontSize = 18.sp, color = MaterialTheme.colorScheme.primary); Spacer(Modifier.size(10.dp)); Text("Continue with Google", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, fontWeight = FontWeight.SemiBold) }
            Spacer(Modifier.height(32.dp))
        }
    }
}

@Composable private fun Field(v: String, on: (String) -> Unit, label: String, type: KeyboardType) =
    OutlinedTextField(v, on, Modifier.fillMaxWidth(), label = { Text(label) }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = type), shape = MaterialTheme.shapes.medium)

@Composable private fun PasswordField(v: String, on: (String) -> Unit, label: String, show: Boolean, toggle: () -> Unit) =
    OutlinedTextField(v, on, Modifier.fillMaxWidth(), label = { Text(label) }, singleLine = true, shape = MaterialTheme.shapes.medium,
        visualTransformation = if (show) VisualTransformation.None else PasswordVisualTransformation(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
        trailingIcon = { IconButton(toggle) { Icon(if (show) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility, if (show) "Hide" else "Show") } })

@Composable private fun Primary(t: String, busy: Boolean, enabled: Boolean, onClick: () -> Unit) =
    Button(onClick, Modifier.fillMaxWidth().height(52.dp), enabled = enabled && !busy) {
        if (busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp) else Text(t, fontWeight = FontWeight.Bold, fontSize = 16.sp)
    }
