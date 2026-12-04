import { Search } from 'lucide-react';
import { statusLabels } from '../utils/format.js';

export function MonthFilter({ value, onChange }) {
  return <label className="field">Month
    <input type="month" min="2000-01" max="2099-12" value={value}
      onChange={(event) => {
        if (/^20\d{2}-(0[1-9]|1[0-2])$/.test(event.target.value)) onChange(event.target.value);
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
  function submit(event) {
    event.preventDefault();
    onSearch(new FormData(event.currentTarget).get('search').trim());
  }
  return <form className="search-filter" role="search" onSubmit={submit}>
    <label className="field">Search employees
      <input type="search" name="search" placeholder="Name, ID, or department" maxLength={80}
        onChange={(event) => { if (!event.target.value.trim()) onSearch(''); }} />
    </label>
    <button className="button button-secondary" type="submit"><Search size={17} />Search</button>
  </form>;
}
