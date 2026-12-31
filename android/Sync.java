package com.adarshroy.daymark;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.cert.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import javax.net.ssl.*;
import org.json.JSONObject;

public final class Sync {
    private final WebView web;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    Sync(WebView web){this.web=web;}
    void close(){worker.shutdownNow();}

    @JavascriptInterface public void send(int id, String config, String payload){
        worker.execute(()->{
            int status=0;
            String response="{}";
            try {
                JSONObject pair=new JSONObject(config);
                String host=pair.getString("host"), ip=pair.getString("ip");
                if(!host.matches("[a-zA-Z0-9-]+\\.local")||!ip.matches("[0-9.]+"))throw new IOException();
                String pin=pair.getString("pin"), token=pair.getString("token");
                if(!pin.matches("[a-f0-9]{64}")||!token.matches("[_a-zA-Z0-9-]{43}"))throw new IOException();
                SSLContext tls=SSLContext.getInstance("TLS");
                tls.init(null,new TrustManager[]{new Pinned(pin)},null);
                for(String address:new String[]{ip,host}){
                    HttpsURLConnection connection=null;
                    try{
                        InetAddress target=InetAddress.getByName(address);
                        if(!target.isSiteLocalAddress())continue;
                        URL url=new URL("https",target.getHostAddress(),4174,"/api/sync");
                        connection=(HttpsURLConnection)url.openConnection(Proxy.NO_PROXY);
                        connection.setSSLSocketFactory(tls.getSocketFactory());
                        connection.setHostnameVerifier((name,session)->{
                            try{return Pinned.matches((X509Certificate)session.getPeerCertificates()[0],pin);}
                            catch(Exception e){return false;}
                        });
                        connection.setConnectTimeout(3500);
                        connection.setReadTimeout(7000);
                        connection.setInstanceFollowRedirects(false);
                        connection.setUseCaches(false);
                        connection.setRequestMethod("POST");
                        connection.setRequestProperty("Authorization","Bearer "+token);
                        connection.setRequestProperty("Content-Type","application/json");
                        connection.setDoOutput(true);
                        try(OutputStream out=connection.getOutputStream()){
                            out.write(payload.getBytes(StandardCharsets.UTF_8));
                        }
                        status=connection.getResponseCode();
                        if(status==200){
                            try(BufferedReader in=new BufferedReader(new InputStreamReader(connection.getInputStream(),StandardCharsets.UTF_8))){
                                response=in.readLine();
                                if(response==null)throw new IOException();
                            }
                        }
                        break;
                    }catch(IOException e){status=0;}
                    finally{if(connection!=null)connection.disconnect();}
                }
            }catch(Exception ignored){status=0;}
            final String script="window.daymarkReply("+id+","+status+","+JSONObject.quote(response)+")";
            web.post(()->web.evaluateJavascript(script,null));
        });
    }

    // The paired leaf certificate is the identity, independent of DHCP addresses.
    private static class Pinned implements X509TrustManager{
        private final String pin;
        Pinned(String pin){this.pin=pin;}
        static boolean matches(X509Certificate cert,String pin)throws CertificateException{
            cert.checkValidity();
            try{
                byte[] digest=MessageDigest.getInstance("SHA-256").digest(cert.getEncoded());
                StringBuilder hex=new StringBuilder();
                for(byte b:digest)hex.append(String.format("%02x", b & 255));
                return pin.equals(hex.toString());
            }catch(java.security.NoSuchAlgorithmException e){throw new CertificateException(e);}
        }
        public void checkServerTrusted(X509Certificate[] chain,String type)throws CertificateException{
            if(chain.length==0||!matches(chain[0],pin))throw new CertificateException();
        }
        public void checkClientTrusted(X509Certificate[] chain,String type)throws CertificateException{throw new CertificateException();}
        public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
    }
}
