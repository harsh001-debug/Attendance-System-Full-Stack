import { useId } from 'react';
import { Search } from 'lucide-react';
import { statusLabels } from '../utils/format.js';

export function MonthFilter({ value, onChange, disabled, max = '2099-12' }) {
  return <label className="field">Month
    <input type="month" min="2000-01" max={max} value={value} disabled={disabled}
      onChange={(event) => {
        const month = event.target.value;
        if (/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) && month <= max) onChange(month);
      }} />
  </label>;
}

export function StatusFilter({ value, onChange }) {
  return <label className="field">Status
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">All statuses</option>
      {Object.entries(statusLabels).map(([status, label]) =>
        <option value={status} key={status}>{label}</option>)}
    </select>
  </label>;
}

export function SearchFilter({ onSearch }) {
  const searchId = useId();
  function submit(event) {
    event.preventDefault();
    onSearch(new FormData(event.currentTarget).get('search').trim());
  }
  return <form className="search-filter" role="search" onSubmit={submit}>
    <label htmlFor={searchId}>Search employees</label>
    <div className="search-control">
      <input id={searchId} type="search" name="search" placeholder="Name, ID, or department" maxLength={80}
        onChange={(event) => { if (!event.target.value.trim()) onSearch(''); }} />
      <button className="icon-button" type="submit" aria-label="Search" title="Search">
        <Search size={17} aria-hidden="true" />
      </button>
    </div>
  </form>;
}
