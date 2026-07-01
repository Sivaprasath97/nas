export const isWorkingNow = (settings: any) => {
  const now = new Date();
  
  // Convert current time to IST
  const options: Intl.DateTimeFormatOptions = { 
    timeZone: 'Asia/Kolkata', 
    hour12: false, 
    hour: '2-digit', 
    minute: '2-digit', 
    weekday: 'long' 
  };
  
  const formatter = new Intl.DateTimeFormat('en-GB', options);
  const parts = formatter.formatToParts(now);
  
  const hour = parts.find(p => p.type === 'hour')?.value || '00';
  const minute = parts.find(p => p.type === 'minute')?.value || '00';
  const weekday = parts.find(p => p.type === 'weekday')?.value || '';
  
  const timeStr = `${hour}:${minute}`;

  if (weekday === 'Sunday') {
    return { isWorking: false, reason: 'Operations are closed on Sundays.' };
  }

  const from = settings?.working_time_from || '10:00';
  const to = settings?.working_time_to || '18:00';

  if (timeStr >= from && timeStr <= to) {
    return { isWorking: true };
  } else {
    return { 
      isWorking: false, 
      reason: `Operational hours are between ${from} and ${to} IST.` 
    };
  }
};
