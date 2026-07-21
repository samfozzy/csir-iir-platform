import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer.jsx';

const TYPE_LABELS = {
  water_quality: 'Water Quality', weather: 'Weather', soil: 'Soil',
  forest_cover: 'Forest Cover', air_quality: 'Air Quality', other: 'Other',
};

export default function PublicMonitoring() {
  const [stations, setStations] = useState(null);

  useEffect(() => { fetch('/api/public/monitoring/stations').then(r => r.json()).then(setStations).catch(() => setStations([])); }, []);

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-ink/10 bg-forest-600 px-6 py-8 text-white">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-3">
            <img src="/csir-logo.png" alt="CSIR logo" className="h-12 w-12 rounded-full bg-white p-0.5" />
            <div>
              <p className="font-display text-xl font-semibold">CSIR Environmental Monitoring</p>
              <p className="text-sm text-forest-100/80">Live and manually-logged readings from CSIR field stations</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link to="/repository" className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10">Knowledge repository &rarr;</Link>
            <Link to="/catalog" className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10">Innovation catalog &rarr;</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {!stations ? (
          <p className="text-sm text-slate-500">Loading&hellip;</p>
        ) : stations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/15 bg-white/50 px-6 py-10 text-center">
            <p className="font-display text-base font-semibold text-ink">No active stations yet</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {stations.map(s => (
              <div key={s.id} className="rounded-2xl border border-ink/10 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-xs text-slate-500">{s.station_code}</span>
                    <p className="font-display text-base font-semibold text-ink">{s.name}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-forest-100 px-2.5 py-1 text-xs font-semibold text-forest-700">{TYPE_LABELS[s.station_type]}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{s.institute_name}{s.location_name ? ` · ${s.location_name}` : ''}</p>
                {s.latest_readings.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No readings yet.</p>
                ) : (
                  <div className="mt-3 divide-y divide-ink/5 border-t border-ink/5 pt-2">
                    {s.latest_readings.map((r, i) => (
                      <div key={i} className="flex justify-between py-1 text-sm">
                        <span className="text-slate-500">{r.parameter}</span>
                        <span className="font-mono text-ink">{r.value}{r.unit ? ` ${r.unit}` : ''}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer className="mx-6" />
    </div>
  );
}
