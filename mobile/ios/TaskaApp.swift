import SwiftUI
import UIKit
import WebKit

@main
struct TaskaApp: App {
    var body: some Scene {
        WindowGroup {
            TaskaView()
                .preferredColorScheme(.light)
        }
    }
}

struct TaskaView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> TaskaController { TaskaController() }
    func updateUIViewController(_ controller: TaskaController, context: Context) {}
}

final class TaskaController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, UIDocumentPickerDelegate {
    private var web: WKWebView!
    private var fileURL: URL?
    private var writer: FileHandle?

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.userContentController.add(self, name: "taskaDevice")
        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view = web
        openBundle()
    }

    private func openBundle() {
        guard let page = Bundle.main.url(forResource: "Taska", withExtension: "html"),
              let text = try? String(contentsOf: page, encoding: .utf8) else {
            web.loadHTMLString("<p>Taska.html is missing from the app bundle.</p>", baseURL: nil)
            return
        }
        // A fixed, reserved origin keeps the private data store stable across app updates.
        web.loadHTMLString(text, baseURL: URL(string: "https://taska.invalid/"))
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { openBundle() }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.absoluteString == "about:blank" || (url.scheme == "https" && url.host == "taska.invalid") {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated, ["http", "https"].contains(url.scheme ?? "") {
            UIApplication.shared.open(url)
        }
    }

    private func alert(_ text: String, answer: ((Bool) -> Void)? = nil, done: (() -> Void)? = nil) {
        let box = UIAlertController(title: "Taska", message: text, preferredStyle: .alert)
        if let answer = answer {
            box.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in answer(false) })
        }
        box.addAction(UIAlertAction(title: "OK", style: .default) { _ in answer?(true); done?() })
        present(box, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        alert(message, answer: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        alert(message, done: completionHandler)
    }

    private func cleanUp() {
        try? writer?.close()
        writer = nil
        if let fileURL = fileURL {
            try? FileManager.default.removeItem(at: fileURL.deletingLastPathComponent())
        }
        fileURL = nil
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.name == "taskaDevice",
              let parts = message.body as? [String], parts.count == 2 else { return }
        do {
            switch parts[0] {
            case "begin":
                cleanUp()
                guard let info = try JSONSerialization.jsonObject(with: Data(parts[1].utf8)) as? [String:String],
                      let name = info["name"], !name.isEmpty, name != ".", name != "..", !name.contains("/") else { return }
                let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let destination = folder.appendingPathComponent(name)
                fileURL = destination
                try Data().write(to: destination)
                writer = try FileHandle(forWritingTo: destination)
            case "data":
                guard let writer = writer, let data = Data(base64Encoded: parts[1]) else { cleanUp(); return }
                try writer.write(contentsOf: data)
            case "end":
                guard let url = fileURL, let stream = writer else { return }
                try stream.close()
                writer = nil
                let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
                picker.delegate = self
                present(picker, animated: true)
            case "print":
                let printer = UIPrintInteractionController.shared
                printer.printFormatter = web.viewPrintFormatter()
                printer.present(animated: true, completionHandler: nil)
            default: cleanUp()
            }
        } catch {
            cleanUp()
            alert("Unable to prepare the file. Check local storage and try again.")
        }
    }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { cleanUp() }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { cleanUp() }
}
