package com.nexora.ai;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.content.ContentValues;
import android.provider.MediaStore;
import android.util.Base64;
import java.io.OutputStream;
import android.speech.tts.TextToSpeech;
import android.webkit.*;
import java.io.InputStream;
import java.util.Locale;
import java.util.Scanner;

public class MainActivity extends Activity {
    private ValueCallback<Uri[]> files;
    private TextToSpeech tts;
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 1);
        tts = new TextToSpeech(this, s -> {});
        web = new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(this, "Android");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (files != null) files.onReceiveValue(null);
                files = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                startActivityForResult(i, 2);
                return true;
            }
        });
        try (InputStream in = getAssets().open("index.html")) {
            String html = new Scanner(in, "UTF-8").useDelimiter("\\A").next();
            web.loadDataWithBaseURL("https://app.nexora.local/", html, "text/html", "UTF-8", null);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    @Override protected void onActivityResult(int req, int result, Intent data) {
        if (req == 2 && files != null) {
            files.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            files = null;
        }
    }

    @JavascriptInterface public void speak(String text, String lang) {
        tts.setLanguage(new Locale(lang));
        tts.speak(text.substring(0, Math.min(text.length(), 3900)), TextToSpeech.QUEUE_FLUSH, null, "n");
    }

    @JavascriptInterface public boolean saveImage(String base64) {
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, "nexora_" + System.currentTimeMillis() + ".png");
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
        v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/NEXORA");
        Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        if (uri == null) return false;
        try (OutputStream out = getContentResolver().openOutputStream(uri)) {
            out.write(Base64.decode(base64, Base64.DEFAULT));
            return true;
        } catch (Exception e) {
            getContentResolver().delete(uri, null, null);
            return false;
        }
    }

    @Override protected void onDestroy() {
        tts.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
