package fr.cordage.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import fr.cordage.app.ui.AppViewModel
import fr.cordage.app.ui.CordageApp
import fr.cordage.app.ui.CordageTheme
import fr.cordage.app.ui.LoginScreen

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            CordageTheme(vm.theme) {
                if (vm.loggedIn) CordageApp(vm) else LoginScreen(vm)
            }
        }
    }
}
