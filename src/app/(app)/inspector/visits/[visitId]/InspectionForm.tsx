'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Btn, Input, Badge, PageHeader } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { SignaturePad } from '@/components/SignaturePad';
import {
  Camera, ChevronDown, ChevronUp, MapPin, AlertTriangle, CheckCircle2,
  Plus, Trash2, Battery, Timer, Package, RefreshCw,
} from 'lucide-react';

type Visit = {
  id: string;
  status: string;
  site: {
    id: string;
    name: string;
    latitude?: number | null;
    longitude?: number | null;
    address?: string | null;
    client: { name: string };
    areas: any[];
  };
  inspection: null | {
    id: string;
    status: string;
    gpsFlag: boolean;
    reviewComment?: string | null;
    startDistanceM?: number | null;
    areaScores: any[];
    itemFlags: any[];
    readings: any[];
    replacements: any[];
    equipmentAssessments?: any[];
    equipmentCounts?: any[];
    inspectorSignature?: string | null;
    clientRepresentativeName?: string | null;
    clientSignature?: string | null;
    signedAt?: string | null;
  };
};

type AreaScore = 'GOOD' | 'BAD' | 'REFILL';

type Reading = {
  batteryBars?: number;
  daysRemaining?: number;
};

type Replacement = {
  installationId: string;
  consumableModelId: string;
  quantity: number;
};

type Flag = {
  installationId: string;
  note: string;
  photoPath?: string;
};

type EquipmentStatus = 'GOOD' | 'BAD' | 'REPLACE';

type EquipmentAssessment = {
  installationId: string;
  unitNumber: number;
  location: string;
  status: EquipmentStatus;
  note: string;
  photoPath?: string;
};

function assessmentKey(installationId: string, unitNumber: number) {
  return `${installationId}:${unitNumber}`;
}

function getGPS(): Promise<{ lat: number; lng: number; accuracy?: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      return reject(new Error('GPS not available in this browser'));
    }

    navigator.geolocation.getCurrentPosition(
      (p) => resolve({
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        accuracy: p.coords.accuracy,
      }),
      (e) => reject(new Error(
        e.code === 1
          ? 'Location permission denied. Enable GPS to continue.'
          : 'Unable to get your location. Try again.'
      )),
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  });
}

export function InspectionForm({ visit }: { visit: Visit }) {
  const router = useRouter();
  const toast = useToast();

  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(!!visit.inspection);

  const [scores, setScores] = useState<Record<string, AreaScore>>(() => {
    const initial: Record<string, AreaScore> = {};

    (visit.inspection?.areaScores ?? []).forEach((item: any) => {
      initial[item.areaId] = item.score as AreaScore;
    });

    return initial;
  });

  const [readings, setReadings] = useState<Record<string, Reading>>(() => {
    const initial: Record<string, Reading> = {};

    (visit.inspection?.readings ?? []).forEach((item: any) => {
      initial[item.installationId] = {
        batteryBars: item.batteryBars ?? undefined,
        daysRemaining: item.daysRemaining ?? undefined,
      };
    });

    return initial;
  });

  const [replacements, setReplacements] = useState<Replacement[]>(() =>
    (visit.inspection?.replacements ?? []).map((item: any) => ({
      installationId: item.installationId,
      consumableModelId: item.consumableModelId,
      quantity: item.quantity,
    }))
  );

  const [flags, setFlags] = useState<Flag[]>(() =>
    (visit.inspection?.itemFlags ?? []).map((item: any) => ({
      installationId: item.installationId,
      note: item.note,
      photoPath: item.photoPath ?? undefined,
    }))
  );

  // Initial equipment assessments from the database.
  const [equipmentAssessments, setEquipmentAssessments] = useState<
    Record<string, EquipmentAssessment>
  >(() => {
    const initial: Record<string, EquipmentAssessment> = {};

    (visit.inspection?.equipmentAssessments ?? []).forEach((item: any) => {
      const key = assessmentKey(item.installationId, item.unitNumber);

      initial[key] = {
        installationId: item.installationId,
        unitNumber: item.unitNumber,
        location: item.location ?? '',
        status: item.status as EquipmentStatus,
        note: item.note ?? '',
        photoPath: item.photoPath ?? undefined,
      };
    });

    return initial;
  });

  // Quantidade encontrada por instalação. O inventário oficial não é alterado.
  const [inspectorSignature, setInspectorSignature] = useState(
    visit.inspection?.inspectorSignature ?? ''
  );
  const [clientRepresentativeName, setClientRepresentativeName] = useState(
    visit.inspection?.clientRepresentativeName ?? ''
  );
  const [clientSignature, setClientSignature] = useState(
    visit.inspection?.clientSignature ?? ''
  );

  const [equipmentCounts, setEquipmentCounts] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};

    const savedCounts = visit.inspection?.equipmentCounts ?? [];

    for (const area of visit.site.areas) {
      for (const installation of area.installations ?? []) {
        const saved = savedCounts.find(
          (item: any) => item.installationId === installation.id
        );

        initial[installation.id] =
          saved?.foundQuantity ?? installation.quantity;
      }
    }

    return initial;
  });

  const [draftReadyVisitId, setDraftReadyVisitId] = useState<string | null>(null);
  const restoredDraftVisitId = useRef<string | null>(null);

  // Auto-save.
  useEffect(() => {
    if (
      draftReadyVisitId !== visit.id ||
      !started ||
      visit.inspection?.status === 'SUBMITTED' ||
      visit.inspection?.status === 'APPROVED'
    ) {
      return;
    }

    const draft = {
      scores,
      readings,
      replacements,
      flags,
      equipmentAssessments,
      equipmentCounts,
      inspectorSignature,
      clientRepresentativeName,
      clientSignature,
    };

    sessionStorage.setItem(
      `draft_${visit.id}`,
      JSON.stringify(draft)
    );
  }, [
    scores,
    readings,
    replacements,
    flags,
    equipmentAssessments,
    equipmentCounts,
    inspectorSignature,
    clientRepresentativeName,
    clientSignature,
    started,
    visit.id,
    visit.inspection?.status,
    draftReadyVisitId,
  ]);

  // Restore draft once per visit.
  useEffect(() => {
    if (restoredDraftVisitId.current === visit.id) return;

    restoredDraftVisitId.current = visit.id;

    const draftStr = sessionStorage.getItem(`draft_${visit.id}`);

    if (!draftStr) {
      setDraftReadyVisitId(visit.id);
      return;
    }

    try {
      const draft = JSON.parse(draftStr);

      setScores(
        draft.scores && typeof draft.scores === 'object'
          ? draft.scores
          : {}
      );

      setReadings(
        draft.readings && typeof draft.readings === 'object'
          ? draft.readings
          : {}
      );

      setReplacements(
        Array.isArray(draft.replacements)
          ? draft.replacements
          : []
      );

      setFlags(
        Array.isArray(draft.flags)
          ? draft.flags
          : []
      );

      setEquipmentAssessments(
        draft.equipmentAssessments &&
        typeof draft.equipmentAssessments === 'object'
          ? draft.equipmentAssessments
          : {}
      );

      if (
        draft.equipmentCounts &&
        typeof draft.equipmentCounts === 'object'
      ) {
        setEquipmentCounts((previous) => ({
          ...previous,
          ...draft.equipmentCounts,
        }));
      }

      if (typeof draft.inspectorSignature === 'string') {
        setInspectorSignature(draft.inspectorSignature);
      }

      if (typeof draft.clientRepresentativeName === 'string') {
        setClientRepresentativeName(draft.clientRepresentativeName);
      }

      if (typeof draft.clientSignature === 'string') {
        setClientSignature(draft.clientSignature);
      }
    } catch {
      sessionStorage.removeItem(`draft_${visit.id}`);
    }

    setDraftReadyVisitId(visit.id);
  }, [visit.id]);

  const scored = Object.keys(scores).length;
  const total = visit.site.areas.length;

  const progress = total === 0
    ? 0
    : Math.round((scored / total) * 100);

  async function start() {
    setBusy(true);

    try {
      const gps = await getGPS();

      const response = await fetch(
        `/api/inspections/${visit.id}/start`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(gps),
        }
      );

      if (!response.ok) {
        if (response.status === 404) {
          toast('API route missing. Please restart the server.', 'error');
          return;
        }

        const responseText = await response.text();

        try {
          const error = JSON.parse(responseText);
          toast(error.error ?? 'Failed to start', 'error');
        } catch {
          toast('Server error: ' + response.status, 'error');
        }

        return;
      }

      const data = await response.json();

      setStarted(true);

      if (data.gpsFlag) {
        toast('GPS flag set — you may be far from the site', 'error');
      } else {
        toast('Inspection started', 'success');
      }

      router.refresh();
    } catch (e: any) {
      toast(e.message ?? 'GPS required', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    const missing = visit.site.areas.filter(
      (area: any) => !scores[area.id]
    );

    if (missing.length > 0) {
      toast(
        `Score all areas. Missing: ${missing.map((a: any) => a.name).join(', ')}`,
        'error'
      );
      return;
    }

    if (!inspectorSignature) {
      toast('Inspector signature is required.', 'error');
      return;
    }

    if (clientRepresentativeName.trim().length < 2) {
      toast('Enter the client representative name.', 'error');
      return;
    }

    if (!clientSignature) {
      toast('Client representative signature is required.', 'error');
      return;
    }

    // Every individual dispenser must be assessed.
    for (const area of visit.site.areas) {
      for (const installation of area.installations ?? []) {
        const foundQuantity =
          equipmentCounts[installation.id] ?? installation.quantity;

        for (let unit = 1; unit <= foundQuantity; unit++) {
          const key = assessmentKey(installation.id, unit);
          const assessment = equipmentAssessments[key];

          if (!assessment?.status) {
            toast(
              `Evaluate dispenser ${installation.dispenserModel.name} - L${unit} in ${area.name}.`,
              'error'
            );
            return;
          }

          if (!assessment.location?.trim()) {
            toast(
              `Specify the exact location of ${installation.dispenserModel.name} - L${unit}.`,
              'error'
            );
            return;
          }

          if (assessment.status === 'BAD') {
            if (!assessment.note.trim()) {
              toast(
                `Description required for ${installation.dispenserModel.name} - L${unit}.`,
                'error'
              );
              return;
            }

            if (!assessment.photoPath) {
              toast(
                `Photo required for ${installation.dispenserModel.name} - L${unit}.`,
                'error'
              );
              return;
            }
          }
        }
      }
    }

    if (!confirm('Submit inspection? You cannot edit it after this.')) {
      return;
    }

    setBusy(true);

    try {
      const gps = await getGPS();

      const payload = {
        areaScores: Object.entries(scores).map(
          ([areaId, score]) => ({ areaId, score })
        ),

        readings: Object.entries(readings).map(
          ([installationId, reading]) => ({
            installationId,
            batteryBars: reading.batteryBars ?? null,
            daysRemaining: reading.daysRemaining ?? null,
          })
        ),

        replacements: replacements.map((replacement) => ({
          ...replacement,
          note: '',
        })),

        itemFlags: flags.map((flag) => ({
          ...flag,
          photoPath: flag.photoPath ?? null,
        })),

        equipmentCounts: visit.site.areas.flatMap((area: any) =>
          (area.installations ?? []).map((installation: any) => ({
            installationId: installation.id,
            foundQuantity:
              equipmentCounts[installation.id] ?? installation.quantity,
          }))
        ),

        equipmentAssessments: Object.values(equipmentAssessments)
          .filter((assessment) => {
            const found =
              equipmentCounts[assessment.installationId] ??
              visit.site.areas
                .flatMap((area: any) => area.installations ?? [])
                .find((item: any) => item.id === assessment.installationId)
                ?.quantity ??
              0;

            return assessment.unitNumber <= found;
          })
          .map((assessment) => ({
            installationId: assessment.installationId,
            unitNumber: assessment.unitNumber,
            location: assessment.location.trim(),
            status: assessment.status,
            note: assessment.note.trim() || null,
            photoPath: assessment.photoPath ?? null,
          })),

        inspectorSignature,
        clientRepresentativeName: clientRepresentativeName.trim(),
        clientSignature,
        gps,
      };

      const response = await fetch(
        `/api/inspections/${visit.id}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const responseText = await response.text();

        try {
          const error = JSON.parse(responseText);
          toast(error.error ?? 'Failed to submit', 'error');
        } catch {
          toast('Server error: ' + response.status, 'error');
        }

        return;
      }

      sessionStorage.removeItem(`draft_${visit.id}`);

      toast('Submitted — waiting for supervisor review', 'success');

      router.push('/inspector/visits');
    } catch (e: any) {
      toast(e.message ?? 'GPS required', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!started) {
    return (
      <div className="max-w-lg mx-auto">
        <PageHeader
          title={visit.site.client.name}
          description={visit.site.name}
          icon={MapPin}
        />

        {visit.inspection?.reviewComment && (
          <Card className="mb-3 border-amber-200 bg-amber-50">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />

              <div>
                <div className="font-medium text-amber-900 text-sm">
                  Supervisor rejected this inspection
                </div>

                <div className="text-sm text-amber-800 mt-1">
                  {visit.inspection.reviewComment}
                </div>
              </div>
            </div>
          </Card>
        )}

        <Card>
          <div className="text-center py-6">
            <div className="mx-auto w-14 h-14 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center mb-3">
              <MapPin className="w-7 h-7" />
            </div>

            <div className="font-medium text-slate-900">
              Location required
            </div>

            <div className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              We need your GPS position to record where this inspection starts.
              Your location is only used to verify you're at the site.
            </div>

            <Btn
              onClick={start}
              loading={busy}
              size="lg"
              className="mt-4 w-full sm:w-auto"
            >
              Start inspection
            </Btn>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        title={visit.site.client.name}
        description={`${visit.site.name} · ${visit.site.address ?? ''}`}
        icon={MapPin}
      />

      {visit.inspection?.reviewComment && (
        <Card className="mb-3 border-amber-200 bg-amber-50">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />

            <div>
              <div className="font-medium text-amber-900 text-sm">
                Needs fixes
              </div>

              <div className="text-sm text-amber-800 mt-1">
                {visit.inspection.reviewComment}
              </div>
            </div>
          </div>
        </Card>
      )}

      {visit.inspection?.gpsFlag && (
        <Card className="mb-3 border-red-200 bg-red-50">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />

            <div>
              <div className="font-medium text-red-900 text-sm">
                GPS flag
              </div>

              <div className="text-sm text-red-800 mt-1">
                {visit.inspection.startDistanceM == null
                  ? 'This site has no GPS coordinates set. Ask your supervisor to update the site location.'
                  : `You started ${Math.round(visit.inspection.startDistanceM)}m away from the site (limit 200m).`}
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="sticky top-[56px] md:top-0 z-10 bg-slate-50/95 backdrop-blur pt-2 pb-3 -mx-4 px-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-slate-600 font-medium">
            Progress
          </span>

          <span className="text-slate-500">
            {scored}/{total} areas
          </span>
        </div>

        <div className="w-full bg-slate-200 rounded-full h-2">
          <div
            className="bg-brand-600 h-2 rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        {visit.site.areas.map((area: any) => (
          <AreaCard
            key={area.id}
            area={area}
            score={scores[area.id]}
            onScore={(score: AreaScore) =>
              setScores((previous) => ({
                ...previous,
                [area.id]: score,
              }))
            }
            readings={readings}
            setReadings={setReadings}
            replacements={replacements}
            setReplacements={setReplacements}
            flags={flags}
            setFlags={setFlags}
            equipmentAssessments={equipmentAssessments}
            setEquipmentAssessments={setEquipmentAssessments}
            equipmentCounts={equipmentCounts}
            setEquipmentCounts={setEquipmentCounts}
          />
        ))}
      </div>

      <Card className="mt-4">
        <div className="mb-4">
          <h2 className="font-semibold text-slate-900">
            Inspection signatures
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Both signatures are required before the inspection can be submitted.
          </p>
        </div>

        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Inspector&apos;s Signature <span className="text-red-500">*</span>
            </label>
            <SignaturePad
              value={inspectorSignature}
              onChange={setInspectorSignature}
              label="Inspector signature"
            />
          </div>

          <div className="border-t border-slate-100 pt-5">
            <label
              htmlFor="client-representative-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Client Representative&apos;s Full Name <span className="text-red-500">*</span>
            </label>
            <Input
              id="client-representative-name"
              value={clientRepresentativeName}
              onChange={(event) => setClientRepresentativeName(event.target.value)}
              placeholder="Enter the representative's full name"
              maxLength={120}
            />

            <label className="block text-sm font-medium text-slate-700 mt-4 mb-2">
              Client Representative&apos;s Signature <span className="text-red-500">*</span>
            </label>
            <SignaturePad
              value={clientSignature}
              onChange={setClientSignature}
              label="Client representative signature"
            />
          </div>
        </div>
      </Card>

      <div className="sticky bottom-20 md:bottom-4 mt-4 z-10">
        <Btn
          onClick={submit}
          loading={busy}
          size="lg"
          className="w-full shadow-lg"
        >
          Submit inspection
        </Btn>
      </div>
    </div>
  );
}

function AreaCard({
  area,
  score,
  onScore,
  readings,
  setReadings,
  replacements,
  setReplacements,
  flags,
  setFlags,
  equipmentAssessments,
  setEquipmentAssessments,
  equipmentCounts,
  setEquipmentCounts,
}: any) {
  const [showMore, setShowMore] = useState(false);

  const compat = useMemo(() => {
    const result: any = {};

    for (const installation of area.installations) {
      result[installation.id] =
        installation.dispenserModel.compatibilities.map(
          (compatibility: any) => compatibility.consumableModel
        );
    }

    return result;
  }, [area.installations]);

  const withBattery = area.installations.filter(
    (installation: any) => installation.dispenserModel.hasBattery
  );

  const withCountdown = area.installations.filter(
    (installation: any) => installation.dispenserModel.hasCountdown
  );

  const areaReplacements = replacements.filter(
    (replacement: any) =>
      area.installations.some(
        (installation: any) => installation.id === replacement.installationId
      )
  );

  const areaFlags = flags.filter(
    (flag: any) =>
      area.installations.some(
        (installation: any) => installation.id === flag.installationId
      )
  );

  const hasDetails =
    withBattery.length > 0 || withCountdown.length > 0;

  return (
    <Card>
      <div className="flex justify-between items-start mb-3">
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 truncate">
            {area.name}
          </div>

          <div className="text-xs text-slate-500">
            {area.installations.length} item
            {area.installations.length !== 1 ? 's' : ''}
          </div>
        </div>

        {score && (
          <Badge
            color={
              score === 'GOOD'
                ? 'green'
                : score === 'BAD'
                  ? 'red'
                  : 'amber'
            }
            dot
          >
            {score.toLowerCase()}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => onScore('GOOD')}
          className={`py-3.5 rounded-lg font-medium transition active:scale-[0.98] min-h-[52px] border-2 ${
            score === 'GOOD'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
              : 'bg-white border-emerald-200 text-emerald-700 hover:border-emerald-400'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 mx-auto mb-0.5" />
          <span className="text-xs">Good</span>
        </button>

        <button
          onClick={() => onScore('BAD')}
          className={`py-3.5 rounded-lg font-medium transition active:scale-[0.98] min-h-[52px] border-2 ${
            score === 'BAD'
              ? 'bg-red-600 text-white border-red-600 shadow-sm'
              : 'bg-white border-red-200 text-red-700 hover:border-red-400'
          }`}
        >
          <AlertTriangle className="w-4 h-4 mx-auto mb-0.5" />
          <span className="text-xs">Bad</span>
        </button>

        <button
          onClick={() => onScore('REFILL')}
          className={`py-3.5 rounded-lg font-medium transition active:scale-[0.98] min-h-[52px] border-2 ${
            score === 'REFILL'
              ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
              : 'bg-white border-amber-200 text-amber-700 hover:border-amber-400'
          }`}
        >
          <Package className="w-4 h-4 mx-auto mb-0.5" />
          <span className="text-xs">Refill</span>
        </button>
      </div>

      {/* Individual dispenser assessments */}
      <EquipmentAssessmentSection
        area={area}
        assessments={equipmentAssessments}
        setAssessments={setEquipmentAssessments}
        equipmentCounts={equipmentCounts}
        setEquipmentCounts={setEquipmentCounts}
      />

      {(hasDetails || areaFlags.length > 0 || areaReplacements.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {areaFlags.length > 0 && (
            <Badge color="red">
              {areaFlags.length} flag{areaFlags.length > 1 ? 's' : ''}
            </Badge>
          )}

          {areaReplacements.length > 0 && (
            <Badge color="amber">
              {areaReplacements.length} replacement
              {areaReplacements.length > 1 ? 's' : ''}
            </Badge>
          )}
        </div>
      )}

      <button
        onClick={() => setShowMore(!showMore)}
        className="mt-3 flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 font-medium"
      >
        {showMore
          ? <ChevronUp className="w-4 h-4" />
          : <ChevronDown className="w-4 h-4" />}

        {showMore
          ? 'Hide details'
          : 'Readings, replacements & flags'}
      </button>

      {showMore && (
        <div className="mt-4 space-y-4 pt-4 border-t border-slate-100">
          {withBattery.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
                <Battery className="w-4 h-4" />
                Battery
              </div>

              {withBattery.map((installation: any) => (
                <div key={installation.id} className="mb-2">
                  <div className="text-xs text-slate-600 mb-1.5">
                    {installation.dispenserModel.name} ×
                    {installation.quantity}
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 1, 2, 3].map((bars) => (
                      <button
                        key={bars}
                        onClick={() =>
                          setReadings((previous: Record<string, Reading>) => ({
                            ...previous,
                            [installation.id]: {
                              ...previous[installation.id],
                              batteryBars: bars,
                            },
                          }))
                        }
                        className={`py-3 rounded-lg border-2 font-semibold transition min-h-[48px] ${
                          readings[installation.id]?.batteryBars === bars
                            ? 'bg-brand-600 text-white border-brand-600'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-brand-300'
                        }`}
                      >
                        {bars}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {withCountdown.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
                <Timer className="w-4 h-4" />
                Days remaining
              </div>

              {withCountdown.map((installation: any) => (
                <div
                  key={installation.id}
                  className="flex items-center gap-2 mb-1.5"
                >
                  <span className="text-xs text-slate-600 flex-1 truncate">
                    {installation.dispenserModel.name} ×
                    {installation.quantity}
                  </span>

                  <Input
                    type="number"
                    min={0}
                    placeholder="days"
                    value={readings[installation.id]?.daysRemaining ?? ''}
                    onChange={(e) =>
                      setReadings((previous: Record<string, Reading>) => ({
                        ...previous,
                        [installation.id]: {
                          ...previous[installation.id],
                          daysRemaining: e.target.value === ''
                            ? undefined
                            : Number(e.target.value),
                        },
                      }))
                    }
                    className="max-w-[100px] !py-2 !text-sm"
                  />
                </div>
              ))}
            </div>
          )}

          <ReplacementSection
            area={area}
            compat={compat}
            replacements={replacements}
            setReplacements={setReplacements}
          />

          <FlagSection
            area={area}
            flags={flags}
            setFlags={setFlags}
          />
        </div>
      )}
    </Card>
  );
}

function EquipmentAssessmentSection({
  area,
  assessments,
  setAssessments,
  equipmentCounts,
  setEquipmentCounts,
}: any) {
  const installations = area.installations ?? [];

  if (installations.length === 0) return null;

  return (
    <div className="mt-4 pt-4 border-t border-slate-100">
      <div className="flex items-center justify-between mb-3">
        <div className="font-medium text-sm text-slate-800">
          Individual dispenser assessment
        </div>

        <Badge color="blue">
          {installations.reduce(
            (total: number, item: any) =>
              total + (equipmentCounts[item.id] ?? item.quantity),
            0
          )} found units
        </Badge>
      </div>

      <div className="space-y-3">
        {installations.map((installation: any) => (
          <div
            key={installation.id}
            className="rounded-xl border border-blue-100 bg-blue-50/40 p-3"
          >
            <div className="mb-3">
              <div className="font-medium text-sm text-slate-800">
                {installation.dispenserModel.name}
              </div>

              {installation.locationNote && (
                <div className="text-xs text-slate-500 mt-1">
                  <MapPin className="w-3 h-3 inline mr-1" />
                  {installation.locationNote}
                </div>
              )}

              <div className="text-xs text-slate-500 mt-1">
                Contract: {installation.contractType ?? 'Not set'}
                {' · '}
                Expected: {installation.quantity}
              </div>

              <div className="mt-3 rounded-lg border border-blue-100 bg-white p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-slate-700">
                      Units found
                    </div>
                    <div className="text-xs text-slate-500">
                      Inventory quantity remains unchanged.
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={(equipmentCounts[installation.id] ?? installation.quantity) <= 0}
                      onClick={() => {
                        const next = Math.max(
                          0,
                          (equipmentCounts[installation.id] ?? installation.quantity) - 1
                        );

                        setEquipmentCounts((previous: Record<string, number>) => ({
                          ...previous,
                          [installation.id]: next,
                        }));

                        setAssessments((previous: Record<string, EquipmentAssessment>) =>
                          Object.fromEntries(
                            Object.entries(previous).filter(([key, item]) =>
                              item.installationId !== installation.id ||
                              item.unitNumber <= next
                            )
                          )
                        );
                      }}
                      className="w-9 h-9 rounded-lg border border-slate-300 text-slate-700 disabled:opacity-40"
                      aria-label="Remove one unit"
                    >
                      −
                    </button>

                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={equipmentCounts[installation.id] ?? installation.quantity}
                      onChange={(event) => {
                        const raw = event.target.value;
                        if (raw === '') return;

                        const next = Math.min(500, Math.max(0, Math.floor(Number(raw))));
                        if (!Number.isFinite(next)) return;

                        setEquipmentCounts((previous: Record<string, number>) => ({
                          ...previous,
                          [installation.id]: next,
                        }));

                        setAssessments((previous: Record<string, EquipmentAssessment>) =>
                          Object.fromEntries(
                            Object.entries(previous).filter(([key, item]) =>
                              item.installationId !== installation.id ||
                              item.unitNumber <= next
                            )
                          )
                        );
                      }}
                      className="w-16 h-9 text-center rounded-lg border border-slate-300 text-sm font-semibold"
                      aria-label="Units found"
                    />

                    <button
                      type="button"
                      disabled={(equipmentCounts[installation.id] ?? installation.quantity) >= 500}
                      onClick={() => {
                        const next =
                          (equipmentCounts[installation.id] ?? installation.quantity) + 1;

                        setEquipmentCounts((previous: Record<string, number>) => ({
                          ...previous,
                          [installation.id]: next,
                        }));
                      }}
                      className="w-9 h-9 rounded-lg border border-blue-300 bg-blue-50 text-blue-700 disabled:opacity-40"
                      aria-label="Add one unit"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {Array.from(
                {
                  length: equipmentCounts[installation.id] ?? installation.quantity,
                },
                (_, index) => index + 1
              ).map((unitNumber) => {
                const key = assessmentKey(
                  installation.id,
                  unitNumber
                );

                const assessment: EquipmentAssessment =
                  assessments[key] ?? {
                    installationId: installation.id,
                    unitNumber,
                    location: '',
                    status: undefined as any,
                    note: '',
                    photoPath: undefined,
                  };

                return (
                  <EquipmentUnitCard
                    key={key}
                    unitNumber={unitNumber}
                    assessment={assessment}
                    onChange={(updated: EquipmentAssessment) => {
                      setAssessments((previous: Record<string, EquipmentAssessment>) => ({
                        ...previous,
                        [key]: updated,
                      }));
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EquipmentUnitCard({
  unitNumber,
  assessment,
  onChange,
}: {
  unitNumber: number;
  assessment: EquipmentAssessment;
  onChange: (assessment: EquipmentAssessment) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast('Only JPG, PNG and WEBP images are allowed.', 'error');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast('Maximum photo size is 5 MB.', 'error');
      e.target.value = '';
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/inspections/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        toast(result.error ?? 'Upload failed', 'error');
        return;
      }

      onChange({
        ...assessment,
        photoPath: result.photoPath,
      });

      toast('Photo attached', 'success');
    } catch {
      toast('Unable to upload photo.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function selectStatus(status: EquipmentStatus) {
    onChange({
      ...assessment,
      status,
    });
  }

  return (
    <div className="rounded-lg bg-white border border-slate-200 p-3">
      <div className="flex items-center justify-between mb-3">
        <div className="font-semibold text-sm text-slate-800">
          Unit L{unitNumber}
        </div>

        {assessment.status && (
          <Badge
            color={
              assessment.status === 'GOOD'
                ? 'green'
                : assessment.status === 'BAD'
                  ? 'red'
                  : 'amber'
            }
            dot
          >
            {assessment.status === 'GOOD'
              ? 'Good'
              : assessment.status === 'BAD'
                ? 'Bad'
                : 'Replace'}
          </Badge>
        )}
      </div>

      <div className="mb-3">
        <label className="block text-xs font-medium text-slate-600 mb-1">
          Exact Location <span className="text-red-500">*</span>
        </label>

        <input
          type="text"
          value={assessment.location ?? ''}
          onChange={(e) =>
            onChange({
              ...assessment,
              location: e.target.value,
            })
          }
          placeholder="e.g. Entrance of men's bathroom"
          className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400"
          maxLength={200}
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => selectStatus('GOOD')}
          className={`rounded-lg border-2 py-2.5 text-xs font-medium transition ${
            assessment.status === 'GOOD'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white text-emerald-700 border-emerald-200 hover:border-emerald-400'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 mx-auto mb-1" />
          Good
        </button>

        <button
          type="button"
          onClick={() => selectStatus('BAD')}
          className={`rounded-lg border-2 py-2.5 text-xs font-medium transition ${
            assessment.status === 'BAD'
              ? 'bg-red-600 text-white border-red-600'
              : 'bg-white text-red-700 border-red-200 hover:border-red-400'
          }`}
        >
          <AlertTriangle className="w-4 h-4 mx-auto mb-1" />
          Bad
        </button>

        <button
          type="button"
          onClick={() => selectStatus('REPLACE')}
          className={`rounded-lg border-2 py-2.5 text-xs font-medium transition ${
            assessment.status === 'REPLACE'
              ? 'bg-amber-500 text-white border-amber-500'
              : 'bg-white text-amber-700 border-amber-200 hover:border-amber-400'
          }`}
        >
          <RefreshCw className="w-4 h-4 mx-auto mb-1" />
          Replace
        </button>
      </div>

      {assessment.status && (
        <div className="mt-3 space-y-2">
          <textarea
            value={assessment.note}
            onChange={(e) =>
              onChange({
                ...assessment,
                note: e.target.value,
              })
            }
            placeholder={
              assessment.status === 'BAD'
                ? 'Describe the damage (required)'
                : 'Additional observations (optional)'
            }
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={onFile}
            />

            <Btn
              size="sm"
              variant="secondary"
              onClick={() => fileRef.current?.click()}
              loading={uploading}
              icon={Camera}
            >
              {assessment.photoPath ? 'Change photo' : 'Add photo'}
            </Btn>

            {assessment.photoPath && (
              <Badge color="green">
                Photo attached
              </Badge>
            )}

            {assessment.status === 'BAD' && (
              <span className="text-xs text-red-600">
                Description and photo required
              </span>
            )}
          </div>

          {assessment.photoPath && (
            <div className="relative inline-block">
              <img
                src={`/api/photos/${assessment.photoPath}`}
                alt={`Dispenser L${unitNumber}`}
                className="w-24 h-24 object-cover rounded-lg border border-slate-200"
              />

              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...assessment,
                    photoPath: undefined,
                  })
                }
                className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 shadow"
                aria-label="Remove photo"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ReplacementSection({
  area,
  compat,
  replacements,
  setReplacements,
}: any) {
  const [instId, setInstId] = useState('');
  const [consumableId, setConsumableId] = useState('');

  const areaReplacements = replacements.filter(
    (replacement: any) =>
      area.installations.some(
        (installation: any) =>
          installation.id === replacement.installationId
      )
  );

  const options = instId
    ? (compat[instId] ?? [])
    : [];

  function add() {
    if (!instId || !consumableId) return;

    setReplacements((previous: Replacement[]) => [
      ...previous,
      {
        installationId: instId,
        consumableModelId: consumableId,
        quantity: 1,
      },
    ]);

    setConsumableId('');
  }

  function remove(idx: number) {
    const target = areaReplacements[idx];

    setReplacements((previous: Replacement[]) =>
      previous.filter((replacement) => replacement !== target)
    );
  }

  return (
    <div>
      <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
        <Package className="w-4 h-4" />
        Replacements
      </div>

      {areaReplacements.map((replacement: any, idx: number) => {
        const installation = area.installations.find(
          (item: any) => item.id === replacement.installationId
        );

        const consumable = (
          compat[replacement.installationId] ?? []
        ).find(
          (item: any) => item.id === replacement.consumableModelId
        );

        return (
          <div
            key={idx}
            className="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-2 mb-1.5 text-sm"
          >
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">
                {consumable?.name}
              </div>

              <div className="text-xs text-slate-500 truncate">
                for {installation?.dispenserModel.name}
              </div>
            </div>

            <input
              type="number"
              min={1}
              value={replacement.quantity}
              onChange={(e) => {
                const next = [...replacements];
                const index = replacements.indexOf(replacement);

                next[index] = {
                  ...replacement,
                  quantity: Number(e.target.value),
                };

                setReplacements(next);
              }}
              className="w-14 border border-slate-300 rounded px-2 py-1 text-center text-sm"
            />

            <button
              onClick={() => remove(idx)}
              className="p-1.5 text-red-600 hover:bg-red-50 rounded"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      })}

      {area.installations.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 mt-2">
          <select
            value={instId}
            onChange={(e) => {
              setInstId(e.target.value);
              setConsumableId('');
            }}
            className="border border-slate-300 rounded-lg px-2 py-2 text-sm"
          >
            <option value="">+ dispenser</option>

            {area.installations.map((installation: any) => (
              <option key={installation.id} value={installation.id}>
                {installation.dispenserModel.name}
              </option>
            ))}
          </select>

          <select
            value={consumableId}
            onChange={(e) => setConsumableId(e.target.value)}
            disabled={!instId}
            className="border border-slate-300 rounded-lg px-2 py-2 text-sm disabled:bg-slate-100"
          >
            <option value="">consumable</option>

            {options.map((consumable: any) => (
              <option key={consumable.id} value={consumable.id}>
                {consumable.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {instId && (
        <Btn
          size="sm"
          variant="secondary"
          onClick={add}
          icon={Plus}
          className="mt-1.5 w-full"
        >
          Add replacement
        </Btn>
      )}
    </div>
  );
}

function FlagSection({ area, flags, setFlags }: any) {
  const [instId, setInstId] = useState('');
  const [note, setNote] = useState('');
  const [photoPath, setPhotoPath] = useState<string | undefined>();

  const [uploading, setUploading] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const areaFlags = flags.filter(
    (flag: any) =>
      area.installations.some(
        (installation: any) => installation.id === flag.installationId
      )
  );

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast('Max 5 MB', 'error');
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/inspections/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const result = await response.json();
        toast(result.error ?? 'Upload failed', 'error');
        return;
      }

      const result = await response.json();

      setPhotoPath(result.photoPath);

      toast('Photo attached', 'success');
    } catch {
      toast('Upload failed', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function add() {
    if (!instId || !note.trim()) return;

    setFlags((previous: Flag[]) => [
      ...previous,
      {
        installationId: instId,
        note: note.trim(),
        photoPath,
      },
    ]);

    setInstId('');
    setNote('');
    setPhotoPath(undefined);
  }

  function remove(idx: number) {
    const target = areaFlags[idx];

    setFlags((previous: Flag[]) =>
      previous.filter((flag) => flag !== target)
    );
  }

  return (
    <div>
      <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
        <AlertTriangle className="w-4 h-4" />
        Flag a product
      </div>

      {areaFlags.map((flag: any, idx: number) => (
        <div
          key={idx}
          className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-1.5 text-sm"
        >
          <div className="flex-1 min-w-0">
            <div className="font-medium text-red-900 truncate">
              {flag.note}
            </div>

            {flag.photoPath && (
              <img
                src={`/api/photos/${flag.photoPath}`}
                alt=""
                className="w-14 h-14 object-cover rounded mt-1.5"
              />
            )}
          </div>

          <button
            onClick={() => remove(idx)}
            className="p-1 text-red-600"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}

      {area.installations.length > 0 && (
        <div className="space-y-1.5 mt-2">
          <select
            value={instId}
            onChange={(e) => setInstId(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-2 py-2 text-sm"
          >
            <option value="">+ choose dispenser</option>

            {area.installations.map((installation: any) => (
              <option key={installation.id} value={installation.id}>
                {installation.dispenserModel.name}
              </option>
            ))}
          </select>

          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (e.g. broken lid)"
            className="w-full border border-slate-300 rounded-lg px-2 py-2 text-sm"
          />

          <div className="flex gap-1.5">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={onFile}
            />

            <Btn
              size="sm"
              variant="secondary"
              onClick={() => fileRef.current?.click()}
              loading={uploading}
              icon={Camera}
            >
              {photoPath ? 'Photo attached' : 'Add photo'}
            </Btn>

            <Btn
              size="sm"
              variant="secondary"
              onClick={add}
              icon={Plus}
              className="flex-1"
            >
              Add flag
            </Btn>
          </div>

          {photoPath && (
            <img
              src={`/api/photos/${photoPath}`}
              alt=""
              className="w-20 h-20 object-cover rounded-lg"
            />
          )}
        </div>
      )}
    </div>
  );
}
