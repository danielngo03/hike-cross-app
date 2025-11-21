package com.cross_app

import android.os.Bundle
import android.view.View
import android.view.animation.AccelerateDecelerateInterpolator
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import org.devio.rn.splashscreen.SplashScreen

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "Cross_App"

    /**
   * Called when activity is being created
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    SplashScreen.show(this, true)
    super.onCreate(savedInstanceState)
    animateSplashLogo()
  }

  /**
   * Animate splash screen logo with fade-in and scale effect
   */
  private fun animateSplashLogo() {
    window.decorView.findViewById<View>(R.id.splash_logo)?.let { logo ->
      logo.animate()
        .alpha(1f)
        .scaleX(1.1f)
        .scaleY(1.1f)
        .setDuration(800)
        .setInterpolator(AccelerateDecelerateInterpolator())
        .withEndAction {
          logo.animate()
            .scaleX(1f)
            .scaleY(1f)
            .setDuration(600)
            .setInterpolator(AccelerateDecelerateInterpolator())
            .start()
        }
        .start()
    }
  }

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
