const placeholders = Array.from({ length: 6 }, (_, index) => index);

function Shape({ className }) {
  return <div className={'skeleton ' + className} />;
}

function TableRows() {
  return <div className="skeleton-table">
    {placeholders.slice(0, 5).map((row) => <div className="skeleton-row" key={row}>
      <Shape className="h-3 w-3/4" />
      <Shape className="h-3 w-1/2" />
      <Shape className="h-3 w-2/3" />
      <Shape className="h-5 w-2/3 rounded-full" />
    </div>)}
  </div>;
}

export function TableLoading({ label }) {
  return <>
    <p className="sr-only" role="status">{label}</p>
    <div aria-hidden="true"><TableRows /></div>
  </>;
}

function Metrics({ hr }) {
  return <div className={hr ? 'metrics-grid hr-metrics' : 'metrics-grid'}>
    {placeholders.slice(0, hr ? 6 : 5).map((metric) => <div className="metric panel" key={metric}>
      <Shape className="h-4 w-24" />
      <Shape className="mt-2 h-6 w-12" />
    </div>)}
  </div>;
}

function Chart() {
  return <div className="panel chart-panel">
    <Shape className="h-5 w-36" />
    <div className="chart-plot flex flex-col justify-evenly pl-10">
      <Shape className="h-5 w-4/5" />
      <Shape className="h-5 w-1/3" />
      <Shape className="h-5 w-3/5" />
      <Shape className="h-5 w-2/5" />
    </div>
  </div>;
}

function Clock() {
  return <div className="panel p-4 sm:p-5">
    <Shape className="h-5 w-28" />
    <Shape className="mt-4 h-28 w-full" />
    <div className="my-4 grid grid-cols-3 gap-3">
      {placeholders.slice(0, 3).map((item) => <Shape className="h-7 w-3/4" key={item} />)}
    </div>
    <div className="grid grid-cols-2 gap-3"><Shape className="h-10" /><Shape className="h-10" /></div>
  </div>;
}

export function ClockLoading() {
  return <>
    <p className="sr-only" role="status">Loading time clock…</p>
    <div aria-hidden="true"><Clock /></div>
  </>;
}

export function ChartLoading() {
  return <>
    <p className="sr-only" role="status">Loading monthly attendance…</p>
    <div aria-hidden="true"><Chart /></div>
  </>;
}

function EmployeeOverview() {
  return <>
    <div className="overview-grid">
      <Clock />
      <Chart />
    </div>
    <Metrics />
    <div className="panel"><div className="section-heading"><Shape className="h-5 w-36" /></div><TableRows /></div>
  </>;
}

function HrOverview() {
  return <>
    <Metrics hr />
    <Chart />
  </>;
}

export function OverviewLoading({ hr = false, heading = false }) {
  return <>
    <p className="sr-only" role="status">{hr ? 'Loading HR overview…' : 'Loading attendance overview…'}</p>
    <div className="skeleton-overview" aria-hidden="true">
      {heading && <div className="grid gap-3"><Shape className="h-9 w-40" /><Shape className="h-4 w-56 max-w-full" /></div>}
      {hr ? <HrOverview /> : <EmployeeOverview />}
    </div>
  </>;
}
