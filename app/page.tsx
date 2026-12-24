'use client';

import { useEffect, useRef, useState } from 'react';
import CalendarCanvas from './components/CalendarCanvas';
import ToolPalette from './components/ToolPalette';

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface OcrResult {
  date: string;
  task_title: string;
  due_date: string;
  due_time: string;
  raw_text: string;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export default function Home() {
  const [selectedYear] = useState(2026);
  const [selectedMonth, setSelectedMonth] = useState(11);
  const [tasks, setTasks] = useState<Record<string, OcrResult>>({});
  const [status, setStatus] = useState('Write inside any date box, then click "Read".');
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [tasksLoaded, setTasksLoaded] = useState(false);
 const [now, setNow] = useState(0);
  const notifiedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setNow(Date.now());
    const saved = localStorage.getItem('tasks');
    if (saved) setTasks(JSON.parse(saved));
    setTasksLoaded(true);
  }, []);

  useEffect(() => {
    if (!tasksLoaded) return;
    localStorage.setItem('tasks', JSON.stringify(tasks));
  }, [tasks, tasksLoaded]);

  useEffect(() => {
    const timer = setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);

      if (!subscription) return;

      Object.entries(tasks).forEach(([dateKey, task]) => {
        const dueTime = new Date(`${task.due_date}T${task.due_time}`).getTime();
        const id = `${dateKey}-${task.due_date}-${task.due_time}`;

        if (dueTime <= currentTime && !notifiedRef.current.has(id)) {
          notifiedRef.current.add(id);
          fetch('/api/push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              subscription,
              title: 'InkCal Reminder',
              body: `${task.task_title} (${task.due_time})`,
            }),
          });
        }
      });
    }, 10000); // checks every 10 seconds

    return () => clearInterval(timer);
  }, [tasks, subscription]);

  const monthName = new Date(selectedYear, selectedMonth).toLocaleString('default', { month: 'long' });
  const firstDayOfMonth = new Date(selectedYear, selectedMonth, 1).getDay();
  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

  const handleOcrRequest = async (dateLabel: string, imageBase64: string) => {
    setStatus(`Reading note for ${dateLabel}...`);
    try {
      const res = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, cellDate: dateLabel }),
      });
      if (!res.ok) throw new Error('OCR failed');
      const data = await res.json();
      setTasks((prev) => ({ ...prev, [dateLabel]: { date: dateLabel, ...data } }));
      setStatus(`Saved: "${data.task_title}" (Due ${data.due_date} at ${data.due_time})`);

      if (subscription) {
        await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: dateLabel,
            title: data.task_title,
            due_date: data.due_date,
            due_time: data.due_time,
            subscription,
          }),
        });
      }
    } catch {
      setStatus('Could not read the note. Check the terminal for the error.');
    }
  };

  const removeTask = (date: string) => {
    setTasks((prev) => {
      if (!prev[date]) return prev;
      const next = { ...prev };
      delete next[date];
      return next;
    });

    fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date }),
    });
  };

  const enableReminders = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setStatus('Push is not supported here. On iPad, add to Home Screen first.');
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted') {
        setStatus('Notification permission denied.');
        return;
      }
      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      });
      setSubscription(sub);
      setStatus('Reminders enabled! Click "Test Push" to check.');
    } catch (err) {
      console.error(err);
      setStatus('Failed to enable reminders. Check the console.');
    }
  };

  const sendTestPush = async () => {
    if (!subscription) {
      setStatus('Click "Enable Reminders" first.');
      return;
    }
    const res = await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription, title: 'InkCal Test', body: 'Reminders work!' }),
    });
    setStatus(res.ok ? 'Test notification sent!' : 'Error sending test notification.');
  };

  const button = 'rounded-lg border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100';

  return (
    <main className="min-h-screen bg-gray-50 p-4 pb-28 md:p-8 md:pb-28 text-gray-900">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">InkCal</h1>
            <p className="text-sm text-gray-500">{status}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={enableReminders} className={button}>Enable Reminders</button>
            <button onClick={sendTestPush} className={button}>Test Push</button>
            <button onClick={() => setSelectedMonth((m) => (m === 0 ? 11 : m - 1))} className={button}>Prev</button>
            <span className="min-w-[150px] text-center font-semibold">{monthName} {selectedYear}</span>
            <button onClick={() => setSelectedMonth((m) => (m === 11 ? 0 : m + 1))} className={button}>Next</button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-100">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day} className="py-2 text-center text-xs font-semibold uppercase text-gray-600">{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="h-32 border-b border-r border-gray-100 bg-gray-50/60" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateLabel = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const task = tasks[dateLabel];
              const upcoming = task && new Date(`${task.due_date}T${task.due_time}`).getTime() > now;

              return (
                <div key={dateLabel} className="relative flex h-32 flex-col border-b border-r border-gray-200 bg-white">
                  <span className="pointer-events-none absolute left-2 top-1 text-xs font-medium text-gray-400">{day}</span>
                  <CalendarCanvas
                    dateLabel={dateLabel}
                    tool={tool}
                    onExportImage={handleOcrRequest}
                    onEmpty={removeTask}
                  />
                  {upcoming && (
                    <div className="pointer-events-none absolute inset-x-1 bottom-1 truncate rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                      {task.due_time} • {task.task_title}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <ToolPalette tool={tool} setTool={setTool} />
    </main>
  );
}
