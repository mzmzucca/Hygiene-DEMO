'use client';

import { useEffect, useState, useRef } from 'react';
import {
  Card,
  Btn,
  PageHeader,
  EmptyState,
  Tabs,
} from '@/components/ui';
import { useToast } from '@/components/Toast';
import {
  Upload,
  CheckCircle2,
  FileUp,
  AlertTriangle,
} from 'lucide-react';

export function ImportPage() {
  const toast = useToast();

  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [dispensers, setDispensers] = useState<any[]>([]);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'preview' | 'review'>('preview');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    async function loadDispensers() {
      try {
        const response = await fetch('/api/catalogue/dispensers');

        if (!response.ok) {
          throw new Error('Não foi possível carregar o catálogo.');
        }

        const data = await response.json();
        setDispensers(data.dispensers ?? []);
      } catch (error) {
        toast('Erro ao carregar o catálogo de dispensadores.', 'error');
      }
    }

    loadDispensers();
  }, []);

  async function handleFileUpload(file: File) {
    setLoading(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/import/preview', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error ?? 'Não foi possível processar o ficheiro.');
      }

      const data = await response.json();

      setPreview(data);
      setOverrides({});

      const names: Record<string, string> = {};

      for (const group of data.groups ?? []) {
        for (const site of group.siteNames) {
          names[site] = group.parentName;
        }
      }

      setClientNames(names);
      setTab('preview');

      toast('Ficheiro processado com sucesso.', 'success');
    } catch (error: any) {
      toast(error.message ?? 'Erro ao carregar o ficheiro.', 'error');
    } finally {
      setLoading(false);
    }
  }

  const reviewRows = (preview?.rows ?? []).filter(
    (row: any) => row.match === 'review'
  );

  // Agrupar ocorrências pelo nome original do equipamento.
  // Uma associação será aplicada a todas as ocorrências desse nome.
  const reviewGroups = Array.from(
    reviewRows.reduce((map: Map<string, any>, row: any) => {
      const existing = map.get(row.rawName);

      if (existing) {
        existing.count += 1;
        existing.totalQuantity += row.quantity;

        if (!existing.sites.includes(row.blockHeader)) {
          existing.sites.push(row.blockHeader);
        }
      } else {
        map.set(row.rawName, {
          rawName: row.rawName,
          count: 1,
          totalQuantity: row.quantity,
          bestCandidate: row.bestCandidate,
          confidence: row.confidence,
          sites: [row.blockHeader],
        });
      }

      return map;
    }, new Map<string, any>()).values()
  );

  const unresolvedGroups = reviewGroups.filter(
    (group: any) => !overrides[group.rawName]
  );

  async function confirm() {
    if (submittingRef.current || !preview) return;

    if (unresolvedGroups.length > 0) {
      toast(
        `Ainda existem ${unresolvedGroups.length} nomes de equipamentos por resolver.`,
        'error'
      );

      setTab('review');
      return;
    }

    if (dispensers.length === 0) {
      toast('O catálogo de dispensadores não está disponível.', 'error');
      return;
    }

    const confirmed = window.confirm(
      `Confirmar importação?\n\n` +
      `Clientes: ${preview.summary.clients}\n` +
      `Sites: ${preview.summary.sites}\n` +
      `Registos de equipamento: ${preview.summary.installations}\n` +
      `Quantidade total: ${preview.summary.totalQuantity}\n\n` +
      `Esta operação irá gravar os dados na base de dados.`
    );

    if (!confirmed) return;

    submittingRef.current = true;
    setLoading(true);

    const byClient: Record<string, string[]> = {};

    for (const [site, client] of Object.entries(clientNames)) {
      const parentName = client.trim();

      if (!parentName) {
        toast(`O cliente associado ao site "${site}" não tem nome.`, 'error');
        setLoading(false);
        submittingRef.current = false;
        return;
      }

      if (!byClient[parentName]) {
        byClient[parentName] = [];
      }

      byClient[parentName].push(site);
    }

    const groups = Object.entries(byClient).map(
      ([parentName, siteNames]) => ({
        parentName,
        siteNames,
      })
    );

    try {
      const response = await fetch('/api/import/confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          groups,
          rows: preview.rows,
          overrides,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));

        throw new Error(
          error.error || 'O servidor não conseguiu confirmar a importação.'
        );
      }

      const result = await response.json();

      toast(
        `Importação concluída: ${result.clientCount} clientes e ${result.created} instalações.`,
        'success'
      );

      setPreview(null);
      setOverrides({});
      setClientNames({});
      setTab('preview');
    } catch (error: any) {
      toast(error.message || 'Falha na importação.', 'error');
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  }

  return (
    <div className="space-y-4 max-w-5xl">

      <PageHeader
        title="Import Excel"
        description="Import inventory data, clients and dispenser installations."
        icon={Upload}
      />

      {!preview && (
        <Card>
          <div
            className="border-2 border-dashed border-slate-300 rounded-xl p-10 text-center hover:bg-slate-50 transition cursor-pointer"
            onClick={() => !loading && fileInputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              event.currentTarget.classList.add(
                'bg-brand-50',
                'border-brand-400'
              );
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              event.currentTarget.classList.remove(
                'bg-brand-50',
                'border-brand-400'
              );
            }}
            onDrop={(event) => {
              event.preventDefault();

              event.currentTarget.classList.remove(
                'bg-brand-50',
                'border-brand-400'
              );

              if (loading) return;

              const file = event.dataTransfer.files?.[0];

              if (file && file.name.toLowerCase().endsWith('.xlsx')) {
                handleFileUpload(file);
              } else {
                toast('Seleccione um ficheiro Excel .xlsx.', 'error');
              }
            }}
          >
            <input
              type="file"
              accept=".xlsx"
              className="hidden"
              ref={fileInputRef}
              disabled={loading}
              onChange={(event) => {
                const file = event.target.files?.[0];

                if (file) {
                  handleFileUpload(file);
                }

                event.target.value = '';
              }}
            />

            <div className="w-16 h-16 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileUp className="w-8 h-8" />
            </div>

            <div className="text-lg font-semibold text-slate-900 mb-1">
              {loading
                ? 'A processar o ficheiro...'
                : 'Click to upload or drag and drop'}
            </div>

            <div className="text-sm text-slate-500">
              Inventário e controlo de consumo de Clientes.xlsx
            </div>
          </div>
        </Card>
      )}

      {preview && (
        <>
          {/* RESUMO */}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">

            <Card padded={false} className="p-3">
              <div className="text-[11px] text-slate-500 uppercase">
                Clients
              </div>
              <div className="text-xl font-semibold">
                {preview.summary.clients}
              </div>
            </Card>

            <Card padded={false} className="p-3">
              <div className="text-[11px] text-slate-500 uppercase">
                Sites
              </div>
              <div className="text-xl font-semibold">
                {preview.summary.sites}
              </div>
            </Card>

            <Card padded={false} className="p-3">
              <div className="text-[11px] text-slate-500 uppercase">
                Equipment rows
              </div>
              <div className="text-xl font-semibold">
                {preview.summary.installations}
              </div>
            </Card>

            <Card padded={false} className="p-3">
              <div className="text-[11px] text-slate-500 uppercase">
                Names to review
              </div>

              <div className={`text-xl font-semibold ${
                unresolvedGroups.length > 0
                  ? 'text-amber-600'
                  : 'text-emerald-600'
              }`}>
                {unresolvedGroups.length}
              </div>

              <div className="text-xs text-slate-500">
                {reviewGroups.length} distinct names
              </div>
            </Card>

          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-sm text-blue-800">
            <strong>Import summary:</strong>{' '}
            {preview.summary.totalQuantity} equipment units found in the Excel
            inventory.
          </div>

          {/* TABS */}

          <Tabs
            tabs={[
              {
                key: 'preview',
                label: 'Grouping & sites',
              },
              {
                key: 'review',
                label: 'Equipment review',
                count: unresolvedGroups.length,
              },
            ]}
            active={tab}
            onChange={(key) => setTab(key as 'preview' | 'review')}
          />

          {/* CLIENTES E SITES */}

          {tab === 'preview' && (
            <Card>

              <div className="font-medium mb-2">
                Edit client names to merge or split
              </div>

              <p className="text-xs text-slate-500 mb-3">
                Each site can be associated with a client. Sites with the same
                client name will be grouped together.
              </p>

              <div className="space-y-3 max-h-[500px] overflow-y-auto">

                {preview.groups.map((group: any, index: number) => (
                  <div
                    key={`group-${index}`}
                    className="border border-slate-200 rounded-lg p-3"
                  >

                    <div className="font-medium text-slate-900 text-sm mb-2">
                      {group.parentName}
                    </div>

                    {group.siteNames.map((site: string, siteIndex: number) => (
                      <div
                        key={`site-${index}-${siteIndex}`}
                        className="flex gap-2 items-center ml-2 mt-2"
                      >
                        <div className="flex-1 text-xs text-slate-600 truncate">
                          {site}
                        </div>

                        <input
                          value={clientNames[site] ?? group.parentName}
                          onChange={(event) =>
                            setClientNames({
                              ...clientNames,
                              [site]: event.target.value,
                            })
                          }
                          className="w-44 border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
                          placeholder="Client name"
                        />
                      </div>
                    ))}

                  </div>
                ))}

              </div>
            </Card>
          )}

          {/* REVISÃO DE EQUIPAMENTOS */}

          {tab === 'review' && (
            <Card>

              <div className="mb-4">
                <h3 className="font-semibold text-slate-900">
                  Equipment model identification
                </h3>

                <p className="text-sm text-slate-500 mt-1">
                  Select the correct catalogue model for each distinct
                  equipment name. The selection will apply to every
                  occurrence of that name in the Excel file.
                </p>
              </div>

              {reviewGroups.length === 0 ? (

                <EmptyState
                  icon={CheckCircle2}
                  title="All equipment matched"
                  description="No manual equipment identification is required."
                />

              ) : (

                <div className="space-y-3">

                  {reviewGroups.map((group: any) => {
                    const selected = overrides[group.rawName] ?? '';

                    return (
                      <div
                        key={group.rawName}
                        className={`border rounded-xl p-3 ${
                          selected
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : 'border-amber-200 bg-amber-50/30'
                        }`}
                      >

                        <div className="flex flex-col md:flex-row md:items-start gap-3">

                          <div className="flex-1 min-w-0">

                            <div className="flex items-center gap-2 flex-wrap">

                              <span className="font-semibold text-sm text-slate-900">
                                {group.rawName}
                              </span>

                              {selected ? (
                                <span className="text-xs text-emerald-700 flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Associated
                                </span>
                              ) : (
                                <span className="text-xs text-amber-700 flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  Requires review
                                </span>
                              )}

                            </div>

                            <div className="text-xs text-slate-600 mt-2 space-y-1">

                              <div>
                                Occurrences: <strong>{group.count}</strong>
                                {' · '}
                                Total quantity: <strong>{group.totalQuantity}</strong>
                              </div>

                              <div>
                                Best candidate:{' '}
                                <strong>
                                  {group.bestCandidate || 'No candidate found'}
                                </strong>
                              </div>

                              <div>
                                Matching confidence:{' '}
                                <strong>
                                  {(group.confidence * 100).toFixed(1)}%
                                </strong>
                              </div>

                              <div>
                                Sites:{' '}
                                {group.sites.slice(0, 3).join(', ')}
                                {group.sites.length > 3
                                  ? ` and ${group.sites.length - 3} more`
                                  : ''}
                              </div>

                            </div>

                          </div>

                          <div className="w-full md:w-80">

                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Select catalogue model
                            </label>

                            <select
                              value={selected}
                              onChange={(event) =>
                                setOverrides((previous) => ({
                                  ...previous,
                                  [group.rawName]: event.target.value,
                                }))
                              }
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                            >

                              <option value="">
                                — Select a model —
                              </option>

                              {dispensers.map((dispenser: any) => (
                                <option
                                  key={dispenser.id}
                                  value={dispenser.id}
                                >
                                  {dispenser.code} — {dispenser.name}
                                </option>
                              ))}

                            </select>

                          </div>

                        </div>

                      </div>
                    );
                  })}

                </div>
              )}

            </Card>
          )}

          {/* CONFIRMAÇÃO */}

          {unresolvedGroups.length > 0 && (
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />

              <div>
                <strong>Importation pending.</strong>

                <p className="mt-1">
                  Resolve all {unresolvedGroups.length} distinct equipment
                  names before confirming the import.
                </p>
              </div>
            </div>
          )}

          {unresolvedGroups.length === 0 && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-sm text-emerald-800">
              <CheckCircle2 className="w-5 h-5 shrink-0" />

              All equipment names have been associated with catalogue models.
            </div>
          )}

          <div className="flex justify-end gap-2">

            <Btn
              variant="secondary"
              onClick={() => {
                setPreview(null);
                setOverrides({});
                setClientNames({});
              }}
              disabled={loading}
            >
              Cancel
            </Btn>

            <Btn
              size="lg"
              onClick={confirm}
              disabled={loading || unresolvedGroups.length > 0}
            >
              {loading ? 'Processing...' : 'Confirm import'}
            </Btn>

          </div>

        </>
      )}

    </div>
  );
}
