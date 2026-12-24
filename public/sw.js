self.addEventListener('push', (event) => {
  console.log('Push received:', event.data?.text());
  const data = event.data ? event.data.json() : { title: 'InkCal', body: 'Reminder due!' };
  event.waitUntil(
    self.registration.showNotification(data.title, { body: data.body })
  );
});