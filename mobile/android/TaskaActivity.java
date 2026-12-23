package local.taska.pocket;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.print.PrintManager;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public final class TaskaActivity extends Activity {
    private static final String HOME = "https://taska.invalid/";
    private static final int OPEN = 10, SAVE = 20;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private File pending;
    private final Exports exports = new Exports();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 30) {
            web.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets pad = insets.getInsets(WindowInsets.Type.systemBars()
                     | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(pad.left,pad.top,pad.right,pad.bottom);
                return WindowInsets.CONSUMED;
            });
            web.requestApplyInsets();
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBackInApp);
        }
        if (state != null && state.containsKey("save")) pending = new File(getCacheDir(),state.getString("save"));
        WebSettings prefs = web.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setBlockNetworkLoads(true);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        prefs.setSupportMultipleWindows(false);

        web.addJavascriptInterface(exports,"TaskaDevice");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri target = req.getUrl();
                if (!req.isForMainFrame()) return true;
                if (target.toString().startsWith(HOME+"#")) return false;
                if (("https".equals(target.getScheme()) || "http".equals(target.getScheme()))
                    && !target.toString().startsWith(HOME)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,target).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch(ActivityNotFoundException e) { note("No browser available."); }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                if ("data".equals(scheme) || "blob".equals(scheme)) return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                boolean json = Arrays.toString(params.getAcceptTypes()).contains("json");
                Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                   .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                if(!json) open.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/jpeg","image/png","image/webp","image/gif","application/pdf"});
                try { startActivityForResult(open, OPEN); }
                catch(ActivityNotFoundException e) { picker.onReceiveValue(null); picker=null; note("No file picker available."); }
                return true;
            }
        });
        try (InputStream input = getAssets().open("Taska.html");
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            copy(input,bytes);
            String base = HOME;
            if (Intent.ACTION_SEND.equals(getIntent().getAction())) {
                String text = getIntent().getStringExtra(Intent.EXTRA_TEXT);
                if(text!=null && text.length()<=8192) base+="?text="+Uri.encode(text);
            }
            web.loadDataWithBaseURL(base, new String(bytes.toByteArray(), StandardCharsets.UTF_8),
                "text/html","UTF-8",base);
        } catch(IOException e) { note("Could not open Taska."); }
    }

    private static void copy(InputStream src, OutputStream out) throws IOException {
        byte[] buf = new byte[32768];
        for(int n;(n=src.read(buf))!=-1;)out.write(buf,0,n);
    }
    private void note(String text) {
        runOnUiThread(()-> Toast.makeText(this,text,Toast.LENGTH_LONG).show());
    }
    private void goBackInApp() {
        web.evaluateJavascript("(function(){const d=Array.from(document.querySelectorAll('dialog[open]')).pop();"
            +"if(d){const b=d.querySelector('header .icon');if(b)b.click();return true}"
            +"const a=document.querySelector('aside.show .mobile');if(a){a.click();return true}return false})()",
            done->{if(!"true".equals(done)){if(web.canGoBack()) web.goBack(); else moveTaskToBack(true);}});
    }
    @Override public void onBackPressed() { goBackInApp(); }
    @Override protected void onSaveInstanceState(Bundle state) {
        if (pending != null) state.putString("save",pending.getName());
        super.onSaveInstanceState(state);
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if (request==OPEN && picker!=null) {
            List<Uri> files = new ArrayList<>();
            if(result==RESULT_OK&&data!=null){
                ClipData clip=data.getClipData();
                if(clip!=null) for(int i=0;i<clip.getItemCount();i++) files.add(clip.getItemAt(i).getUri());
                else files.add(data.getData());
                files.removeIf(uri->uri==null||!"content".equals(uri.getScheme()));
            }
            picker.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));
            picker=null;
        } else if (request==SAVE && pending!=null) {
            final File file=pending;
            pending=null;
            final Uri uri=data==null?null:data.getData();
            if(result!=RESULT_OK||uri==null||!"content".equals(uri.getScheme())){file.delete();return;}
            new Thread(()->{
                try (InputStream input = new FileInputStream(file);
                     OutputStream out=getContentResolver().openOutputStream(uri,"wt")) {
                    if(out==null) throw new IOException();
                    copy(input,out);
                    note("File saved.");
                } catch(Exception e) { note("File could not be saved."); }
                finally { file.delete(); }
            }).start();
        }
    }
    private final class Exports {
        private File temp;
        private OutputStream stream;
        private String name,type;
        synchronized void cancel() {
            if(stream!=null)try{stream.close();}catch(IOException ignored){}
            stream=null;
            if(temp!=null)temp.delete();
            temp=null;
        }
        @JavascriptInterface public synchronized void send(String command,String data) {
            try{
                switch(command) {
                case "print":
                    runOnUiThread(()->((PrintManager)getSystemService(PRINT_SERVICE))
                       .print("Taska progress",web.createPrintDocumentAdapter("Taska progress"),null));
                    break;
                case "begin":
                    cancel();
                    JSONObject info=new JSONObject(data);
                    name=info.getString("name").replaceAll("[^\\p{L}\\p{N}(). _-]","_");
                    type=info.getString("type");
                    if(!type.matches("application/(pdf|json)|image/(jpeg|png|gif|webp)|text/(csv|calendar)"))throw new IOException();
                    temp=File.createTempFile("taska-", ".tmp",getCacheDir());
                    stream=new BufferedOutputStream(new FileOutputStream(temp));
                    break;
                case "data":
                    if(stream!=null)stream.write(Base64.decode(data,Base64.NO_WRAP));
                    break;
                case "end":
                    if(stream==null)return;
                    stream.close();stream=null;
                    final File ready=temp;temp=null;
                    final Intent create=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(type).putExtra(Intent.EXTRA_TITLE,name);
                    runOnUiThread(()->{
                        if(pending!=null){ready.delete();return;}
                        pending=ready;
                        try{startActivityForResult(create,SAVE);}
                        catch(ActivityNotFoundException e){pending=null;ready.delete();note("File picker unavailable.");}
                    });
                    break;
                default: cancel();
                }
            }catch(Exception e){cancel();note("Could not prepare file.");}
        }
    }
    @Override protected void onDestroy(){
        exports.cancel();
        web.removeJavascriptInterface("TaskaDevice");
        web.destroy();
        super.onDestroy();
    }
}
