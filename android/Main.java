package com.adarshroy.daymark;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

public final class Main extends Activity {
    private Sync sync;
    @Override protected void onDestroy(){ if(sync!=null) sync.close(); super.onDestroy(); }
    private ValueCallback<Uri[]> chooser;
    private String pending;
    private static final String HOST = "appassets.androidplatform.net";
    private static final int IMPORT = 10, EXPORT = 11;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView web = new WebView(this);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.setBackgroundColor(0xfff7f8f5);
        frame.addView(web);
        setContentView(frame);
        getWindow().getDecorView().setSystemUiVisibility(
            android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
            android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        frame.setOnApplyWindowInsetsListener((v,insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        frame.requestApplyInsets();
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        sync=new Sync(web);
        web.addJavascriptInterface(sync,"DaymarkSync");
        web.addJavascriptInterface(new Backup(),"Daymark");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){ return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request){
                Uri url=request.getUrl();
                String path=url.getPath();
                if (HOST.equals(url.getHost()) && "https".equals(url.getScheme()) && path!=null && path.matches("/(assets/)?[a-zA-Z0-9_.-]+")) {
                    String mime;
                    switch(path.substring(path.lastIndexOf('.')+1)){
                        case "html": mime="text/html";break;
                        case "js": mime="application/javascript";break;
                        case "css": mime="text/css";break;
                        case "woff2": mime="font/woff2";break;
                        case "svg": mime="image/svg+xml";break;
                        case "webp": mime="image/webp";break;
                        case "png": mime="image/png";break;
                        default: mime="application/json";
                    }
                    try{return new WebResourceResponse(mime,null,getAssets().open(path.substring(1)));}
                    catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params){
                if(chooser!=null) chooser.onReceiveValue(null);
                chooser=callback;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json"),IMPORT);
                return true;
            }
        });
        web.loadUrl("https://"+HOST+"/index.html");
    }
    public final class Backup {
        @JavascriptInterface public void save(String json){
            runOnUiThread(()->{
                pending=json;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE,"Daymark.json"),EXPORT);
            });
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(code==IMPORT && chooser!=null){
            chooser.onReceiveValue(uri==null?null:new Uri[]{uri});
            chooser=null;
        }
        if(code==EXPORT){
            if(uri!=null && pending!=null){
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null) throw new IOException();
                    out.write(pending.getBytes("UTF-8"));
                    Toast.makeText(this,"Backup saved",Toast.LENGTH_SHORT).show();
                }catch(Exception ex){Toast.makeText(this,"Backup failed",Toast.LENGTH_LONG).show();}
            }
            pending=null;
        }
    }
}
