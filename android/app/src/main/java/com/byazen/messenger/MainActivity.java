package com.byazen.messenger;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int MIC_REQUEST = 4201;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Голосовые каналы: разрешение на микрофон нужно запросить до первого getUserMedia.
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[] { Manifest.permission.RECORD_AUDIO }, MIC_REQUEST);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setNavigationBarColor(0xFF0B0913);
            getWindow().setStatusBarColor(0xFF0B0913);
        }
    }
}
