package com.selfx.kiosk

import android.Manifest
import android.content.pm.PackageManager
import androidx.core.app.ActivityCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var jewelleryRegionDetector: JewelleryRegionDetector? = null
    private var cameraPermissionResult: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        jewelleryRegionDetector = JewelleryRegionDetector(applicationContext)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "selfx/jewellery_result_region")
            .setMethodCallHandler { call, result ->
                if (call.method == "detectHandRegion") {
                    val bytes = call.argument<ByteArray>("image")
                    if (bytes == null) {
                        result.success(null)
                    } else {
                        jewelleryRegionDetector?.detect(bytes, result) ?: result.success(null)
                    }
                } else {
                    result.notImplemented()
                }
            }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "selfx/live_camera_permission")
            .setMethodCallHandler { call, result ->
                if (call.method != "request") {
                    result.notImplemented()
                } else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    result.success(true)
                } else if (cameraPermissionResult != null) {
                    result.error("CAMERA_PERMISSION_PENDING", "Camera permission request is pending.", null)
                } else {
                    cameraPermissionResult = result
                    ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.CAMERA), 4317)
                }
            }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 4317) {
            cameraPermissionResult?.success(grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED)
            cameraPermissionResult = null
        }
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "selfx/jewellery_result_region")
            .setMethodCallHandler(null)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "selfx/live_camera_permission")
            .setMethodCallHandler(null)
        jewelleryRegionDetector?.close()
        jewelleryRegionDetector = null
        super.cleanUpFlutterEngine(flutterEngine)
    }
}
