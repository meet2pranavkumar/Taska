using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Runtime.InteropServices;
[assembly:System.Reflection.AssemblyVersion("1.1.0.0")]
[assembly:System.Reflection.AssemblyProduct("Taska")]
[assembly:System.Reflection.AssemblyTitle("Taska")]
internal sealed class Taska : Form {
 const string Home="https://taska.invalid/";
 readonly WebView2 web = new WebView2();
 readonly NotifyIcon tray = new NotifyIcon();
 readonly string smoke;
 bool keepRunning;
 bool quitting;
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [STAThread] static int Main(string[] args) {
   SetProcessDPIAware();
   Application.EnableVisualStyles();
   var app = new Taska(args.Length==1 && args[0]=="--smoke" ? Path.Combine(Application.StartupPath, "smoke") : null);
   if(app.smoke==null){
     bool owner;
     using(var signal=new System.Threading.EventWaitHandle(false,System.Threading.EventResetMode.AutoReset,"Local\\TaskaLearningWindow_v1",out owner)){
       if(!owner){signal.Set();return 0;}
       var check=new System.Windows.Forms.Timer{Interval=400};
       check.Tick+=(o,e)=>{if(signal.WaitOne(0))app.Restore();};
       check.Start();
       Application.Run(app);
       check.Dispose();
     }
   }else Application.Run(app);
   return Environment.ExitCode;
 }
 Taska(string test) {
   smoke=test;
   Text="Taska";
   Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
   StartPosition=FormStartPosition.CenterScreen;
   Width=Math.Min(Screen.PrimaryScreen.WorkingArea.Width,1400);
   Height=Math.Min(Screen.PrimaryScreen.WorkingArea.Height,960);
   MinimumSize=new Size(360,520);
   if(smoke!=null){Opacity=0;ShowInTaskbar=false;}
   web.Dock=DockStyle.Fill;
   Controls.Add(web);
   tray.Icon=Icon;
   tray.Text="Taska";
   tray.DoubleClick+=(o,e)=>Restore();
   tray.BalloonTipClicked+=(o,e)=>Restore();
   var menu=new ContextMenuStrip();
   menu.Items.Add("Open Taska",null,(o,e)=>Restore());
   menu.Items.Add("Quit",null,(o,e)=>{quitting=true;Close();});
   tray.ContextMenuStrip=menu;
   FormClosing+=(o,e)=>{
     if(!quitting&&keepRunning&&e.CloseReason==CloseReason.UserClosing&&smoke==null){
       e.Cancel=true;
       Hide();
       Alert("Reminders are active. Right-click the Taska tray icon to quit.");
     }
   };
   FormClosed+=(o,e)=>{tray.Visible=false;tray.Dispose();};
   Shown+=Start;
 }
 void Restore(){Show();WindowState=FormWindowState.Normal;Activate();}
 void Alert(string message){
   if(smoke!=null)return;
   tray.Visible=true;
   tray.ShowBalloonTip(7000,"Taska",message.Length>230?message.Substring(0,230)+"...":message,ToolTipIcon.Info);
 }
 async void Start(object sender,EventArgs ev) {
   try{
     string profile=smoke??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Taska","Profile");
     var env=await CoreWebView2Environment.CreateAsync(null,profile);
     await web.EnsureCoreWebView2Async(env);
     var core=web.CoreWebView2;
     core.Settings.IsGeneralAutofillEnabled=false;
     core.Settings.IsPasswordAutosaveEnabled=false;
     core.Settings.AreHostObjectsAllowed=false;
     core.Settings.AreDevToolsEnabled=false;
     core.Settings.IsStatusBarEnabled=false;
     core.SetVirtualHostNameToFolderMapping("taska.invalid",Path.Combine(Application.StartupPath,"app"),CoreWebView2HostResourceAccessKind.Deny);
     core.NavigationStarting+=(o,e)=>{if(!e.Uri.StartsWith(Home,StringComparison.Ordinal))e.Cancel=true;};
     core.NewWindowRequested+=(o,e)=>{
       e.Handled=true;
       Uri target;
       if(e.IsUserInitiated&&Uri.TryCreate(e.Uri,UriKind.Absolute,out target)&&(target.Scheme=="https"||target.Scheme=="http")){
         try{Process.Start(new ProcessStartInfo(target.AbsoluteUri){UseShellExecute=true});}
         catch{MessageBox.Show("Unable to open your browser.");}
       }
     };
     core.WebMessageReceived+=(o,e)=>{
       if(!e.Source.StartsWith(Home,StringComparison.Ordinal))return;
       string msg=e.TryGetWebMessageAsString();
       if(msg=="on"||msg=="off"){keepRunning=msg=="on";tray.Visible=keepRunning&&smoke==null;}
       else if(keepRunning&&msg.StartsWith("alert:"))Alert(msg.Substring(6));
     };
     core.DownloadStarting+=(o,e)=>{
       if(smoke!=null){e.Cancel=true;return;}
       var deferral=e.GetDeferral();
       BeginInvoke(new Action(()=>{
         try{
           using(var chooser=new SaveFileDialog{FileName=Path.GetFileName(e.ResultFilePath),OverwritePrompt=true}){
             if(chooser.ShowDialog(this)==DialogResult.OK)e.ResultFilePath=chooser.FileName;
             else e.Cancel=true;
           }
         }finally{deferral.Complete();}
       }));
     };
     core.Navigate(Home+"index.html");
     if(smoke!=null){
       for(int i=0;i<60;i++){
         await Task.Delay(350);
         var result=await core.ExecuteScriptAsync("!!document.querySelector('.hero') && document.querySelectorAll('.card').length===3");
         if(result=="true"){
           await core.ExecuteScriptAsync("document.querySelector('.bottom button:not(.example)').click()");
           await Task.Delay(450);
           await core.ExecuteScriptAsync("Array.from(document.querySelectorAll('dialog button')).find(b=>b.textContent.includes('Enable notifications')).click()");
           for(int j=0;j<20&&!keepRunning;j++)await Task.Delay(200);
           if(!keepRunning)throw new Exception("Desktop notification setting did not reach native host.");
           File.WriteAllText(Path.Combine(Application.StartupPath,"smoke.txt"),"PASS - dashboard and native notification bridge");
           Close();return;
         }
       }
       throw new Exception("Load timed out: "+await core.ExecuteScriptAsync("document.body.innerText.slice(0,300)"));
     }
   }catch(Exception ex){
     Environment.ExitCode=1;
     if(smoke!=null)File.WriteAllText(Path.Combine(Application.StartupPath,"smoke.txt"),ex.ToString());
     else MessageBox.Show("Taska could not start. Check Microsoft Edge WebView2 Runtime and keep all app files together.\n\n"+ex.Message,"Taska");
     quitting=true;Close();
   }
 }
}
