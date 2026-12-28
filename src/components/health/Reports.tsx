import { useEffect, useState, type ChangeEvent } from 'react';
import { ArrowDown, ArrowUp, Check, CircleHelp, FileText, LoaderCircle, Trash2, Upload } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/dates';
import { shrinkPhoto } from '../../lib/files';
import type { Report, ReportFinding } from '../../types';

const findingLook: Record<ReportFinding['status'], { label: string; Icon: typeof Check; tone: string }> = {
  low: { label: 'Low', Icon: ArrowDown, tone: 'watch' },
  high: { label: 'High', Icon: ArrowUp, tone: 'watch' },
  normal: { label: 'Normal', Icon: Check, tone: 'ok' },
  unclear: { label: 'Not clear', Icon: CircleHelp, tone: 'info' },
};

export function Reports({ language }: { language: string }) {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [acceptsPhotos, setAcceptsPhotos] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.reports().then(
      (data) => {
        setReports(data.reports);
        setAcceptsPhotos(data.acceptsPhotos);
      },
      (problem: Error) => setError(problem.message),
    );
  }, []);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setIsBusy(true);
    setError('');
    try {
      const isPhoto = file.type.startsWith('image/');
      const body = isPhoto
        ? await shrinkPhoto(file).catch(() => {
            throw new Error('This photo could not be opened. Please try a JPG or PNG.');
          })
        : file;
      if (body.size > 4 * 1024 * 1024) throw new Error('This file is over 4 MB. Try a photo of the page instead.');
      const report = await api.addReport(
        body,
        isPhoto ? file.name.replace(/\.\w+$/, '') + '.jpg' : file.name,
        language,
      );
      setReports((current) => [report, ...(current ?? [])]);
      setOpenId(report._id);
    } catch (problem) {
      setError((problem as Error).message);
    }
    input.value = ''; // Let the same file be chosen again.
    setIsBusy(false);
  };

  const remove = async (id: string) => {
    try {
      await api.deleteReport(id);
      setReports((current) => (current ?? []).filter((report) => report._id !== id));
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  return (
    <div className="stack">
      <section className="card">
        <h2>Understand a lab report</h2>
        <p className="muted">
          Choose a PDF{acceptsPhotos && ' or a clear photo'} of a blood test or other report. You get a simple
          explanation in {language} and questions to ask your doctor. The file is sent to an AI service to be read, and
          is not kept. Cover the name and address if you can.
        </p>
        <label className={isBusy ? 'button upload is-busy' : 'button upload'}>
          {isBusy ? <LoaderCircle aria-hidden className="spin" size={18} /> : <Upload aria-hidden size={18} />}{' '}
          {isBusy ? 'Reading the report…' : 'Choose a report'}
          <input
            accept={acceptsPhotos ? 'application/pdf,image/*' : 'application/pdf'}
            disabled={isBusy}
            onChange={upload}
            type="file"
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>

      {reports?.length === 0 && <p className="muted">No reports yet.</p>}
      {reports?.map(({ _id, explanation, createdAt, filename }) => (
        <details
          className="card report"
          key={_id}
          onToggle={(event) => {
            if (event.currentTarget.open) setOpenId(_id);
          }}
          open={openId === _id}
        >
          <summary>
            <FileText aria-hidden size={22} />
            <span>
              <strong>{explanation.title || filename}</strong>
              <small>{formatDate(createdAt)}</small>
            </span>
          </summary>
          {explanation.seeDoctorSoon && <p className="topic-call">Show this report to a doctor soon.</p>}
          <p>{explanation.summary}</p>
          {explanation.findings.length > 0 && (
            <ul className="rows">
              {explanation.findings.map((finding, index) => {
                const { label, Icon, tone } = findingLook[finding.status] ?? findingLook.unclear;
                return (
                  <li key={index}>
                    <div className="row-main">
                      <strong>
                        {finding.name}: {finding.value}
                      </strong>
                      {finding.range && <small>Usual range: {finding.range}</small>}
                      <p>{finding.meaning}</p>
                    </div>
                    <span className={`status status-${tone}`}>
                      <Icon aria-hidden size={16} /> {label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {explanation.questions.length > 0 && (
            <>
              <h3>Ask your doctor</h3>
              <ul className="plain-list">
                {explanation.questions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </>
          )}
          <p className="muted small">An AI wrote this and can misread numbers. Check them against your paper report.</p>
          <button
            className="chip"
            onClick={() => window.confirm('Delete this report?') && void remove(_id)}
            type="button"
          >
            <Trash2 aria-hidden size={16} /> Delete
          </button>
        </details>
      ))}
    </div>
  );
}
