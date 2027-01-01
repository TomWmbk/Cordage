package fr.cordage.app

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import fr.cordage.app.ui.AppViewModel
import fr.cordage.app.ui.CordageApp
import fr.cordage.app.ui.CordageTheme
import fr.cordage.app.ui.LoginScreen
import fr.cordage.app.ui.isDark

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            // L'heure et la batterie suivent le thème choisi dans l'app, pas celui du téléphone.
            val dark = isDark(vm.theme)
            LaunchedEffect(dark) {
                enableEdgeToEdge(
                    SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { dark },
                    SystemBarStyle.auto(Color.argb(0xe6, 0xff, 0xff, 0xff), Color.argb(0x80, 0x1b, 0x1b, 0x1b)) { dark },
                )
            }
            CordageTheme(vm.theme) {
                if (vm.loggedIn) CordageApp(vm) else LoginScreen(vm)
            }
        }
    }
}
