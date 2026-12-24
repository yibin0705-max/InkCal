import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

export async function POST(req: Request) {
  try {
    const { date, title, due_date, due_time, subscription } = await req.json();

    if (!date || !title || !due_date || !due_time || !subscription) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Store with +08:00 so UTC servers trigger at the right local time
    const dueAt = `${due_date}T${due_time}:00+08:00`;

    const { error } = await supabase
      .from('tasks')
      .upsert(
        {
          date,
          title,
          due_at: dueAt,
          subscription,
          sent: false,
        },
        { onConflict: 'date' }
      );

    if (error) {
      console.error('Supabase upsert error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Tasks API error:', err);
    return NextResponse.json({ error: 'Failed to save task' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { date } = await req.json();
    if (!date) return NextResponse.json({ error: 'Missing date' }, { status: 400 });

    const { error } = await supabase.from('tasks').delete().eq('date', date);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Delete task error:', err);
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}



// trigger redeploy
