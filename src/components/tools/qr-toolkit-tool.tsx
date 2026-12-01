import {
  $,
  component$,
  noSerialize,
  type NoSerialize,
  useSignal,
  useVisibleTask$,
} from '@builder.io/qwik';
import { DownloadIcon, UploadIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  buildVCardQrPayload,
  buildWifiQrPayload,
  decodeQrFromImageData,
  generateQrOutputs,
  type QrErrorCorrection,
} from '../../lib/qr';
import { inspectUrlOffline } from '../../lib/url-privacy';

type QrTab = 'generate' | 'inspect';
type GenPreset = 'raw' | 'wifi' | 'vcard';

export const QrToolkitTool = component$(() => {
  const tab = useSignal<QrTab>('generate');
  const preset = useSignal<GenPreset>('raw');
  const rawPayload = useSignal('https://goblect.pages.dev');
  const ecLevel = useSignal<QrErrorCorrection>('M');

  // Wi-Fi preset
  const wifiSsid = useSignal('');
  const wifiPass = useSignal('');
  const wifiEnc = useSignal<'WPA' | 'WEP' | 'nopass'>('WPA');
  const wifiHidden = useSignal(false);

  // vCard preset
  const vcName = useSignal('');
  const vcOrg = useSignal('');
  const vcPhone = useSignal('');
  const vcEmail = useSignal('');
  const vcUrl = useSignal('');

  const qrPngUrl = useSignal('');
  const qrSvgText = useSignal('');
  const genStatus = useSignal<{ kind: 'idle' | 'done' | 'error'; msg: string }>({
    kind: 'idle',
    msg: 'Enter text or select a template to generate a local QR code.',
  });

  // Inspector state
  const decodedText = useSignal('');
  const decodedNotes = useSignal<string[]>([]);
  const cameraActive = useSignal(false);
  const videoRef = useSignal<HTMLVideoElement | undefined>(undefined);
  const streamRef = useSignal<NoSerialize<MediaStream> | undefined>(undefined);
  const scanTimerRef = useSignal<number | undefined>(undefined);
  const inspectStatus = useSignal<{ kind: 'idle' | 'processing' | 'done' | 'error'; msg: string }>({
    kind: 'idle',
    msg: 'Upload an image containing a QR code or use local camera scanning.',
  });

  const stopCamera$ = $(() => {
    if (scanTimerRef.value !== undefined) {
      window.clearInterval(scanTimerRef.value);
      scanTimerRef.value = undefined;
    }
    const stream = streamRef.value;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.value = undefined;
    }
    if (videoRef.value) {
      videoRef.value.srcObject = null;
    }
    cameraActive.value = false;
  });

  // Ensure camera hardware stream always releases if user leaves page
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    cleanup(() => {
      if (scanTimerRef.value !== undefined) {
        window.clearInterval(scanTimerRef.value);
      }
      const stream = streamRef.value;
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
      }
    });
  });

  const generateQr$ = $(async () => {
    try {
      let content = rawPayload.value;
      if (preset.value === 'wifi') {
        content = buildWifiQrPayload({
          ssid: wifiSsid.value,
          password: wifiPass.value,
          encryption: wifiEnc.value,
          hidden: wifiHidden.value,
        });
        rawPayload.value = content;
      } else if (preset.value === 'vcard') {
        content = buildVCardQrPayload({
          fullName: vcName.value,
          org: vcOrg.value,
          phone: vcPhone.value,
          email: vcEmail.value,
          url: vcUrl.value,
        });
        rawPayload.value = content;
      }

      const out = await generateQrOutputs(content, ecLevel.value, 320);
      qrPngUrl.value = out.pngDataUrl;
      qrSvgText.value = out.svgText;
      genStatus.value = {
        kind: 'done',
        msg: `Generated QR code locally (${content.length} chars, Error Correction ${ecLevel.value}).`,
      };
    } catch (err) {
      qrPngUrl.value = '';
      qrSvgText.value = '';
      genStatus.value = {
        kind: 'error',
        msg: err instanceof Error ? err.message : 'Failed to render QR code.',
      };
    }
  });

  const analyzeDecodedPayload$ = $((text: string) => {
    decodedText.value = text;
    const notes: string[] = [];
    const lower = text.trim().toLowerCase();
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      try {
        const u = inspectUrlOffline(text);
        notes.push(
          `Safe Preview (NOT opened): Registrable domain = "${u.pslDomain || u.hostname}", Scheme = ${u.protocol}`
        );
        for (const w of u.warnings) {
          notes.push(`Warning — ${w.title}: ${w.detail}`);
        }
      } catch {
        notes.push('URL-like string detected (not opened automatically).');
      }
    } else if (lower.startsWith('otpauth://')) {
      notes.push('OTP authenticator provisioning URI detected (treat seed as secret!).');
    } else if (lower.startsWith('wifi:')) {
      notes.push('Wi-Fi network configuration payload detected.');
    }
    decodedNotes.value = notes;
  });

  const decodeUploadedImage$ = $(async (file: File) => {
    inspectStatus.value = { kind: 'processing', msg: `Decoding QR from ${file.name}...` };
    decodedText.value = '';
    decodedNotes.value = [];

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const res = decodeQrFromImageData(imageData);
      if (!res) {
        inspectStatus.value = {
          kind: 'error',
          msg: 'No readable QR code found inside that image.',
        };
        return;
      }
      await analyzeDecodedPayload$(res.data);
      inspectStatus.value = {
        kind: 'done',
        msg: 'QR payload extracted safely without opening any external links.',
      };
    } catch (err) {
      inspectStatus.value = {
        kind: 'error',
        msg: err instanceof Error ? err.message : 'Unable to decode image.',
      };
    }
  });

  const startCameraScan$ = $(async () => {
    await stopCamera$();
    if (!navigator.mediaDevices?.getUserMedia) {
      inspectStatus.value = {
        kind: 'error',
        msg: 'Camera API unavailable in this browser/context (requires HTTPS or localhost).',
      };
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.value = noSerialize(stream);
      cameraActive.value = true;
      inspectStatus.value = {
        kind: 'processing',
        msg: 'Camera active locally — hold QR code steady inside the frame...',
      };
      if (videoRef.value) {
        videoRef.value.srcObject = stream;
        await videoRef.value.play();
      }
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      const timer = window.setInterval(async () => {
        const video = videoRef.value;
        if (!video || !ctx || video.readyState < 2 || video.videoWidth === 0) return;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const res = decodeQrFromImageData(imgData);
        if (res) {
          await stopCamera$();
          await analyzeDecodedPayload$(res.data);
          inspectStatus.value = {
            kind: 'done',
            msg: 'QR captured & decoded locally; camera stopped.',
          };
        }
      }, 250);
      scanTimerRef.value = timer;
    } catch (err) {
      await stopCamera$();
      inspectStatus.value = {
        kind: 'error',
        msg: err instanceof Error ? err.message : 'Camera permission denied or unavailable.',
      };
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented">
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'generate' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'generate';
            stopCamera$();
          }}
        >
          Generate QR
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'inspect' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'inspect';
          }}
        >
          Safe QR Inspector
        </button>
      </div>

      {tab.value === 'generate' ? (
        <div class="tool-stack">
          <div class="segmented">
            <button
              type="button"
              class={`segmented-btn ${preset.value === 'raw' ? 'active' : ''}`}
              onClick$={() => {
                preset.value = 'raw';
              }}
            >
              Text / URL / OTP
            </button>
            <button
              type="button"
              class={`segmented-btn ${preset.value === 'wifi' ? 'active' : ''}`}
              onClick$={() => {
                preset.value = 'wifi';
              }}
            >
              Wi-Fi Card
            </button>
            <button
              type="button"
              class={`segmented-btn ${preset.value === 'vcard' ? 'active' : ''}`}
              onClick$={() => {
                preset.value = 'vcard';
              }}
            >
              vCard Contact
            </button>
          </div>

          {preset.value === 'raw' && (
            <div>
              <label class="field-label" for="qr-raw-input">
                Payload (Text, URL, otpauth:// URI, etc.)
              </label>
              <textarea
                id="qr-raw-input"
                class="text-area mono"
                value={rawPayload.value}
                onInput$={(_, el) => {
                  rawPayload.value = el.value;
                }}
              />
            </div>
          )}

          {preset.value === 'wifi' && (
            <div class="controls-grid">
              <div>
                <label class="field-label" for="qr-ssid">
                  Network SSID
                </label>
                <input
                  id="qr-ssid"
                  type="text"
                  class="text-input"
                  value={wifiSsid.value}
                  onInput$={(_, el) => {
                    wifiSsid.value = el.value;
                  }}
                />
              </div>
              <div>
                <label class="field-label" for="qr-wifi-pass">
                  Password
                </label>
                <input
                  id="qr-wifi-pass"
                  type="password"
                  class="text-input mono"
                  value={wifiPass.value}
                  onInput$={(_, el) => {
                    wifiPass.value = el.value;
                  }}
                />
              </div>
              <div>
                <label class="field-label" for="qr-wifi-enc">
                  Security
                </label>
                <select
                  id="qr-wifi-enc"
                  class="select-input"
                  value={wifiEnc.value}
                  onChange$={(_, el) => {
                    wifiEnc.value = el.value as 'WPA' | 'WEP' | 'nopass';
                  }}
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP (legacy)</option>
                  <option value="nopass">Open (no password)</option>
                </select>
              </div>
              <label class="toggle-tile">
                <input
                  type="checkbox"
                  checked={wifiHidden.value}
                  onChange$={(_, el) => {
                    wifiHidden.value = el.checked;
                  }}
                />
                <span>Hidden SSID</span>
              </label>
            </div>
          )}

          {preset.value === 'vcard' && (
            <div class="controls-grid">
              <div>
                <label class="field-label" for="vc-name">
                  Full Name
                </label>
                <input
                  id="vc-name"
                  type="text"
                  class="text-input"
                  value={vcName.value}
                  onInput$={(_, el) => {
                    vcName.value = el.value;
                  }}
                />
              </div>
              <div>
                <label class="field-label" for="vc-org">
                  Organization
                </label>
                <input
                  id="vc-org"
                  type="text"
                  class="text-input"
                  value={vcOrg.value}
                  onInput$={(_, el) => {
                    vcOrg.value = el.value;
                  }}
                />
              </div>
              <div>
                <label class="field-label" for="vc-phone">
                  Phone
                </label>
                <input
                  id="vc-phone"
                  type="text"
                  class="text-input"
                  value={vcPhone.value}
                  onInput$={(_, el) => {
                    vcPhone.value = el.value;
                  }}
                />
              </div>
              <div>
                <label class="field-label" for="vc-email">
                  Email
                </label>
                <input
                  id="vc-email"
                  type="email"
                  class="text-input"
                  value={vcEmail.value}
                  onInput$={(_, el) => {
                    vcEmail.value = el.value;
                  }}
                />
              </div>
            </div>
          )}

          <div>
            <label class="field-label" for="qr-ec">
              Error Correction Level
            </label>
            <select
              id="qr-ec"
              class="select-input"
              style={{ maxWidth: '280px' }}
              value={ecLevel.value}
              onChange$={(_, el) => {
                ecLevel.value = el.value as QrErrorCorrection;
              }}
            >
              <option value="L">L (~7% recovery)</option>
              <option value="M">M (~15% recovery)</option>
              <option value="Q">Q (~25% recovery)</option>
              <option value="H">H (~30% recovery)</option>
            </select>
          </div>

          <div class="tool-btn-row">
            <button type="button" class="action-btn" onClick$={generateQr$}>
              Generate QR Code
            </button>
          </div>

          <StatusBanner kind={genStatus.value.kind} message={genStatus.value.msg} />

          {qrPngUrl.value && (
            <div class="tool-stack">
              <div class="qr-preview-frame">
                <img src={qrPngUrl.value} alt="Generated QR code" width={240} height={240} />
              </div>
              <div class="tool-btn-row">
                <a href={qrPngUrl.value} download="goblect-qr.png" class="download-btn">
                  <DownloadIcon />
                  <span>Download PNG</span>
                </a>
                <a
                  href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvgText.value)}`}
                  download="goblect-qr.svg"
                  class="secondary-btn"
                >
                  <DownloadIcon />
                  <span>Download SVG</span>
                </a>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div class="tool-stack">
          <div class="tool-notice">
            Decoded QR contents are displayed as plain text first and analyzed offline — links are
            never opened automatically.
          </div>

          <div class="drop-zone">
            <div class="dz-icon">
              <UploadIcon />
            </div>
            <div class="dz-title">Drop a QR image (PNG/JPEG/WebP) or scan with camera</div>
            <div class="tool-btn-row" style={{ justifyContent: 'center', marginTop: '12px' }}>
              <label class="file-select-btn">
                <UploadIcon />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  class="hidden"
                  onChange$={(_, el) => {
                    const f = el.files?.[0];
                    if (f) decodeUploadedImage$(f);
                  }}
                />
              </label>
              {!cameraActive.value ? (
                <button type="button" class="secondary-btn" onClick$={startCameraScan$}>
                  Start Camera Scan
                </button>
              ) : (
                <button type="button" class="secondary-btn" onClick$={stopCamera$}>
                  Stop Camera
                </button>
              )}
            </div>
          </div>

          {cameraActive.value && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <video
                ref={videoRef}
                playsInline
                muted
                style={{
                  maxWidth: '360px',
                  width: '100%',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                }}
              />
            </div>
          )}

          <StatusBanner kind={inspectStatus.value.kind} message={inspectStatus.value.msg} />

          {decodedText.value && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Decoded Payload (Plain Text)
                </span>
                <CopyButton value={decodedText.value} label="Copy Payload" />
              </div>
              <div class="code-block-box">{decodedText.value}</div>
              {decodedNotes.value.length > 0 && (
                <div class="findings-list">
                  {decodedNotes.value.map((n) => (
                    <div key={n} class="finding-item medium">
                      <div class="finding-detail">{n}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
