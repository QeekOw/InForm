"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import InfoSheet from "@/components/InfoSheet";
import PhoneFrame from "@/components/PhoneFrame";
import PhotoConfirm from "@/components/PhotoConfirm";
import { usePrivacyGate } from "@/components/PrivacyNotice";
import ScreenHeader from "@/components/ScreenHeader";
import { btn, Card, cardClass, Modal, OrDivider, Tag } from "@/components/ui";
import { useAuth } from "@/lib/AuthProvider";
import { API_URL } from "@/lib/config";
import { type Capabilities, type ReadJob, type SampleExtraction, type SampleSheetMeta } from "@/lib/inbody";
import { createPdfDataUrl, fileToDataUrl } from "@/lib/photo";
import { clearSheet, loadJSON, removeSessionItem, saveJSON, SESSION_KEYS } from "@/lib/session";

const imgInBody270 = "/upload/inbody-270.png";

/** Provenance stays visible on every card: a reader must never mistake a generated sheet for a measured one. */
function ProvenanceTag({ provenance }: { provenance: SampleSheetMeta["provenance"] }) {
  return provenance === "real" ? <Tag>Real printout</Tag> : <Tag tone="sky">Synthetic</Tag>;
}

const alertClass = "rounded-control bg-danger-soft px-3 py-2 text-xs font-medium text-danger";

export default function Upload() {
  const router = useRouter();
  const { account } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Own photos only: the notice is about what happens to *your* sheet, so the
  // sample gallery isn't gated.
  const { guard, notice: privacyNotice } = usePrivacyGate();

  const [samples, setSamples] = useState<SampleSheetMeta[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [stagedPhoto, setStagedPhoto] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewing, setViewing] = useState<SampleSheetMeta | null>(null);
  // null while the probe is in flight; own-photo actions stay off until the
  // server confirms it can read a photo.
  const [liveReadAvailable, setLiveReadAvailable] = useState<boolean | null>(null);

  // One-shot reason left by a screen that redirected here.
  useEffect(() => {
    const handedOver = loadJSON<string>(SESSION_KEYS.notice);
    if (handedOver) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotice(handedOver);
      removeSessionItem(SESSION_KEYS.notice);
    }
  }, []);

  // A failed probe counts as "no": better to withhold an action than offer one that can't work.
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/capabilities`)
      .then((res) => {
        if (!res.ok) throw new Error(res.statusText);
        return res.json();
      })
      .then((caps: Capabilities) => {
        if (!cancelled) setLiveReadAvailable(caps.live_read_available === true);
      })
      .catch(() => {
        if (!cancelled) setLiveReadAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/samples`)
      .then((res) => {
        if (!res.ok) throw new Error(res.statusText);
        return res.json();
      })
      .then((data: SampleSheetMeta[]) => {
        if (!cancelled && Array.isArray(data)) setSamples(data);
      })
      .catch(() => {
        if (!cancelled) setListError(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectSample = async (sample: SampleSheetMeta) => {
    setSelectedId(sample.id);
    setPickError(null);
    setBusy(true);
    try {
      if (liveReadAvailable === true) {
        // Run the model on the sample sheet.
        const res = await fetch(`${API_URL}/reads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sample_id: sample.id, live: true }),
        });
        if (!res.ok) throw new Error(res.statusText);
        const job: ReadJob = await res.json();
        clearSheet();
        saveJSON(SESSION_KEYS.sampleId, sample.id);
        saveJSON(SESSION_KEYS.readId, job.read_id);
        saveJSON(SESSION_KEYS.photo, `${API_URL}${sample.image_url}`);
        router.push(`/upload/analyzing?read_id=${job.read_id}&live=1`);
      } else {
        // No model here: use the stored read, and always review it first.
        const res = await fetch(`${API_URL}/samples/${sample.id}`);
        if (!res.ok) throw new Error(res.statusText);
        const extraction: SampleExtraction = await res.json();
        clearSheet();
        saveJSON(SESSION_KEYS.sampleId, sample.id);
        saveJSON(SESSION_KEYS.extraction, extraction);
        saveJSON(SESSION_KEYS.photo, `${API_URL}${sample.image_url}`);
        saveJSON(SESSION_KEYS.reading, extraction.status === "complete" && extraction.data ? extraction.data : null);
        router.push("/preview");
      }
    } catch (err) {
      console.error("Error opening sample:", err);
      setPickError("Couldn't open that sample. Check your connection and tap it again.");
      setBusy(false);
    }
  };

  // Picking a file only stages it; nothing is sent until "Confirm and Analyze".
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    if (file.type.startsWith("image/")) {
      try {
        setStagedPhoto(await fileToDataUrl(file));
      } catch {
        setUploadError("Couldn't open that file. Try a JPG or PNG photo of your sheet.");
      }
    } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      setStagedPhoto(createPdfDataUrl(file.name));
    } else {
      setUploadError("That file type isn't supported. Use a JPG, PNG or PDF.");
    }
  };

  const handleConfirmUpload = async () => {
    if (!stagedPhoto) return;
    clearSheet();
    saveJSON(SESSION_KEYS.photo, stagedPhoto);
    setUploadingPhoto(true);
    setUploadError(null);
    try {
      const res = await fetch(`${API_URL}/reads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_data: stagedPhoto, live: true }),
      });
      if (!res.ok) throw new Error(res.statusText);
      const job: ReadJob = await res.json();
      saveJSON(SESSION_KEYS.readId, job.read_id);
      router.push(`/upload/analyzing?read_id=${job.read_id}&upload=1`);
    } catch {
      setUploadError("Couldn't start reading this photo. Check your connection and try again.");
      setUploadingPhoto(false);
    }
  };

  const ownPhotoOff = liveReadAvailable !== true;

  return (
    <PhoneFrame bg="bg-canvas">
      <div className="px-7 pb-12 pt-12 text-on-canvas">
        <ScreenHeader
          title="Upload your InBody 270"
          subtitle="Use a clear photo of the whole sheet."
          backFallbackHref={account ? "/dashboard" : "/"}
        />

        {/* A refusal handed over by another screen: calm and neutral, never an error color. */}
        {notice && (
          <Card className="mt-5 p-4">
            <div role="status">
              <p className="text-sm font-semibold">That read stopped</p>
              <p className="mt-1 text-xs text-ink-muted">{notice}</p>
            </div>
          </Card>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={() => guard(() => fileInputRef.current?.click())}
            disabled={ownPhotoOff || uploadingPhoto}
            className={btn.primary}
          >
            <Icon name="upload" size={20} />
            {liveReadAvailable === null ? "Checking…" : "Upload from device"}
          </button>
          <input ref={fileInputRef} type="file" accept="image/*,.pdf" className="hidden" onChange={handleFileSelected} />
          <button
            type="button"
            onClick={() => guard(() => router.push("/upload/capture"))}
            disabled={ownPhotoOff}
            className={btn.secondary}
          >
            <Icon name="camera" size={20} />
            Take a photo
          </button>
        </div>

        {liveReadAvailable === false && (
          <Card className="mt-4 p-4">
            <p className="text-sm font-semibold">Your own sheet can&apos;t be read here yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              This server has no model to read a photo. The samples below work end to end.
            </p>
          </Card>
        )}
        {uploadError && !stagedPhoto && (
          <p role="alert" className={`mt-3 ${alertClass}`}>
            {uploadError}
          </p>
        )}

        <div className="mt-1 flex justify-center text-ink-muted">
          <InfoSheet title="Getting a good photo" label="Photo tips">
            <p>Only the InBody 270 sheet is supported for now.</p>
            <ul className="list-disc space-y-1.5 pl-4">
              <li>Lay the sheet flat in good light, without glare or shadows.</li>
              <li>Fit the whole sheet in the frame so every number and section is visible.</li>
              <li>Files can be JPG, PNG or PDF.</li>
            </ul>
          </InfoSheet>
        </div>

        <div className="mt-4">
          <OrDivider label="or try a sample" />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <h2 className="text-subheading">Sample sheets</h2>
          <InfoSheet title="About the samples" label="" className="-mr-3 text-ink-muted">
            <p>
              Each sample opens with a stored reading, so you can see the whole flow without a
              sheet of your own.
            </p>
            <p>
              <strong>Synthetic</strong> sheets are generated. They were never measured from a
              person.
            </p>
            <p>
              <strong>Real printouts</strong> are genuine InBody 270 sheets, shared with consent
              and with identifying details removed.
            </p>
          </InfoSheet>
        </div>

        {loadingList ? (
          <p role="status" className="mt-3 text-xs text-ink-muted">
            Loading samples…
          </p>
        ) : listError ? (
          <p role="alert" className={`mt-3 ${alertClass}`}>
            Couldn&apos;t load the samples. The server may be waking up; reload in a moment.
          </p>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {samples.map((sample) => {
              const working = busy && selectedId === sample.id;
              const fallback = sample.source_device === "inbody_270" ? imgInBody270 : null;
              return (
                <li key={sample.id} className="relative">
                  <button
                    type="button"
                    onClick={() => handleSelectSample(sample)}
                    disabled={busy}
                    aria-busy={working}
                    aria-label={`Use sample: ${sample.name}`}
                    className={`${cardClass} flex h-full w-full flex-col p-2 text-left transition-colors hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-wait ${
                      selectedId === sample.id ? "ring-2 ring-brand" : ""
                    }`}
                  >
                    <span className="relative block aspect-[3/4] w-full overflow-hidden rounded-control bg-surface-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        alt=""
                        src={`${API_URL}${sample.image_url}`}
                        className="size-full object-cover object-top"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (fallback && !img.src.endsWith(fallback)) img.src = fallback;
                          else img.style.visibility = "hidden";
                        }}
                      />
                      {working && (
                        <span className="absolute inset-0 flex items-center justify-center bg-ink/40">
                          <span className="size-6 animate-spin rounded-full border-2 border-on-brand border-t-transparent" />
                        </span>
                      )}
                    </span>
                    <span className="flex flex-1 flex-col items-start gap-1 px-1 pb-1 pt-2">
                      <ProvenanceTag provenance={sample.provenance} />
                      <span className="text-xs font-semibold">{sample.name}</span>
                    </span>
                  </button>
                  {/* Look at the sheet and its details without picking it. The 28px dot pads to a 44px hit area. */}
                  <button
                    type="button"
                    onClick={() => setViewing(sample)}
                    aria-label={`Details: ${sample.name}`}
                    className="group absolute right-1.5 top-1.5 flex size-tap items-center justify-center rounded-full focus:outline-none"
                  >
                    <span className="flex size-7 items-center justify-center rounded-full bg-brand text-on-brand shadow-card group-focus-visible:ring-2 group-focus-visible:ring-brand">
                      <Icon name="eye" size={16} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {pickError && (
          <p role="alert" className={`mt-3 ${alertClass}`}>
            {pickError}
          </p>
        )}
      </div>

      <Modal open={viewing !== null} onClose={() => setViewing(null)} title={viewing?.name ?? ""} widthClass="max-w-[370px]">
        {viewing && (
          <>
            <div className="mt-2 flex justify-center">
              <ProvenanceTag provenance={viewing.provenance} />
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={`Sample sheet: ${viewing.name}`} src={`${API_URL}${viewing.image_url}`} className="mt-3 w-full rounded-card shadow-card" />
            {viewing.description && <p className="mt-3 text-xs text-ink-muted">{viewing.description}</p>}
            <button
              type="button"
              className={`${btn.primary} mt-4`}
              onClick={() => {
                const s = viewing;
                setViewing(null);
                handleSelectSample(s);
              }}
            >
              Use this sample
            </button>
            <button type="button" className={`${btn.secondary} mt-2`} onClick={() => setViewing(null)}>
              Close
            </button>
          </>
        )}
      </Modal>

      {privacyNotice}
      {stagedPhoto && (
        <PhotoConfirm
          photo={stagedPhoto}
          busy={uploadingPhoto}
          error={uploadError}
          onBack={() => {
            setStagedPhoto(null);
            setUploadError(null);
          }}
          alternateLabel="Choose other file"
          alternateIcon="image"
          onAlternate={() => fileInputRef.current?.click()}
          onConfirm={handleConfirmUpload}
        />
      )}
    </PhoneFrame>
  );
}
