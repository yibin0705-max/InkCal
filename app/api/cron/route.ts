import * as webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

webpush.setVapidDetails(
  'mailto:you@example.com',
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
);

export async function GET() {
  try {
    const nowIso = new Date().toISOString();

    const { data: dueTasks, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('sent', false)
      .lte('due_at', nowIso);

    if (error) {
      console.error('Cron query error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!dueTasks || dueTasks.length === 0) {
      return NextResponse.json({ sent: 0 });
    }

    let sentCount = 0;
    for (const task of dueTasks) {
      try {
        await webpush.sendNotification(
          task.subscription,
          JSON.stringify({
            title: 'InkCal Reminder',
            body: task.title,
          })
        );

        await supabase
          .from('tasks')
          .update({ sent: true })
          .eq('date', task.date);

        sentCount++;
      } catch (pushErr) {
        console.error(`Failed to send push for ${task.date}:`, pushErr);
      }
    }

    return NextResponse.json({ sent: sentCount });
  } catch (err) {
    console.error('Cron error:', err);
    return NextResponse.json({ error: 'Cron failed' }, { status: 500 });
  }
}