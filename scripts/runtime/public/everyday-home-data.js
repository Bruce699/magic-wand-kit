export const homeWidgets = [
  {
    theme: 'home',
    widgets: [
      {
        id: 'extra-thermostat', title: 'Thermostat',
        metric: ['Indoor temperature', '71°F', 'Living room · Heat set to 70°'],
        chart: [[30, 39, 46, 55, 60, 54, 49, 55], 'Indoor temperature since midnight'],
      },
      {
        id: 'extra-parcel-tracker', title: 'Parcel Tracker',
        note: ['Out for delivery', 'The linen order is on its way.'],
        rows: [['Carrier', 'UPS'], ['Window', '2–5 PM']],
      },
      {
        id: 'extra-laundry', title: 'Laundry',
        metric: ['Time remaining', '24 min', 'Mixed load · Washing'],
        progress: [58, 'Wash cycle progress'],
        footer: ['Rinse next', 'Done at 4:12'],
      },
      {
        id: 'extra-entry-lock', title: 'Entry Lock',
        rows: [['Front door', 'Locked'], ['Back door', 'Locked'], ['Garage', 'Closed']],
        footer: ['Last checked', 'Just now'],
      },
      {
        id: 'extra-cleaning-schedule', title: 'Cleaning Schedule',
        rows: [['Laundry room', 'Today'], ['Kitchen floor', 'Wed'], ['Bathroom', 'Sat']],
        footer: ['Next up', 'Swap towels'],
      },
      {
        id: 'extra-power-usage', title: 'Power Usage',
        metric: ['Daily electricity', '8.6 kWh', 'Used today'],
        chart: [[25, 38, 70, 62, 41, 48, 76, 60, 34, 40], 'Electricity by hour'],
      },
      {
        id: 'extra-internet', title: 'Home Internet',
        metric: ['Download speed', '312 Mbps', 'Wi-Fi · Living room'],
        footer: ['Upload 42 Mbps', '14 ms latency'],
      },
      {
        id: 'extra-home-maintenance', title: 'Home Maintenance',
        note: ['Change the air filter', 'A spare is on the hall closet shelf.'],
        footer: ['18 × 24 × 1', 'Due Saturday'],
      },
      {
        id: 'extra-water-meter', title: 'Water Meter',
        metric: ['Daily water use', '42 gal', 'Today · 6 gal below usual'],
        chart: [[58, 47, 75, 54, 70, 59, 43], 'Seven days of household water use'],
      },
      {
        id: 'extra-room-lights', title: 'Room Lights',
        rows: [['Kitchen', '65%'], ['Living room', '30%'], ['Hall', 'Off']],
        footer: ['Scene', 'Evening'],
      },
    ],
  },
  {
    theme: 'kitchen',
    widgets: [
      {
        id: 'extra-fridge', title: 'Fridge',
        rows: [['Milk', '1 day'], ['Spinach', '2 days'], ['Yogurt', '5 days']],
        footer: ['Use first', 'Open items'],
      },
      {
        id: 'extra-oven-timer', title: 'Oven Timer',
        metric: ['Time remaining', '08:42', 'Sheet-pan vegetables'],
        progress: [68, 'Roast timer progress'],
        footer: ['425°F', 'Middle rack'],
      },
      {
        id: 'extra-meal-plan', title: 'Meal Plan',
        rows: [['Mon', 'Miso salmon'], ['Tue', 'Mushroom pasta'], ['Wed', 'Black bean tacos']],
        footer: ['Next meal', 'Dinner'],
      },
      {
        id: 'extra-coffee', title: 'Coffee',
        note: ['Ethiopia · Guji', 'Washed light roast with peach and jasmine notes.'],
        rows: [['Dose', '18 g'], ['Water', '288 g']],
      },
      {
        id: 'extra-freezer', title: 'Freezer',
        metric: ['Freezer temperature', '0°F', 'Steady since yesterday'],
        chart: [[46, 48, 51, 49, 47, 48, 52, 49], 'Freezer temperature stability'],
      },
      {
        id: 'extra-food-waste', title: 'Food Waste',
        metric: ['Weekly scraps', '1.8 lb', 'Compost collected this week'],
        chart: [[66, 49, 57, 38, 36, 52, 41], 'Daily kitchen scraps by weight'],
      },
      {
        id: 'extra-bread-starter', title: 'Bread Starter',
        metric: ['Time since feeding', '4 hr', 'On the counter · 72°F'],
        progress: [63, 'Rise toward the jar mark'],
        footer: ['Fed at 8 AM', 'Rye blend'],
      },
      {
        id: 'extra-leftovers', title: 'Leftovers',
        rows: [['Lentil soup', '2 servings'], ['Roast carrots', '1 serving'], ['Brown rice', '2 servings']],
        footer: ['Front shelf', 'Use tonight'],
      },
      {
        id: 'extra-pantry', title: 'Pantry Stock',
        rows: [['Olive oil', 'Low'], ['Chickpeas', '3 cans'], ['Jasmine rice', '1 bag']],
        footer: ['Restock next', 'Olive oil'],
      },
      {
        id: 'extra-dishwasher', title: 'Dishwasher',
        metric: ['Time remaining', '18 min', 'Eco cycle · Drying'],
        progress: [82, 'Dishwasher cycle progress'],
        footer: ['Started 2:10', 'Done at 4:04'],
      },
    ],
  },
  {
    theme: 'money',
    widgets: [
      {
        id: 'extra-budget', title: 'Monthly Budget',
        metric: ['Remaining budget', '$418', 'Remaining this month'],
        progress: [65, 'Share of monthly budget used'],
        footer: ['Spent $782', 'Limit $1,200'],
      },
      {
        id: 'extra-bills', title: 'Upcoming Bills',
        rows: [['Internet', '$54'], ['Electricity', '$72'], ['Phone', '$38']],
        footer: ['Due next', 'Internet · Dec 4'],
      },
      {
        id: 'extra-savings-jar', title: 'Savings Jar',
        metric: ['Amount saved', '$640', 'Weekend trip fund'],
        progress: [80, 'Trip savings goal'],
        footer: ['Goal $800', '$160 to go'],
      },
      {
        id: 'extra-subscriptions', title: 'Subscriptions',
        rows: [['Music', '$11.99'], ['Cloud storage', '$2.99'], ['Newspaper', '$8.00']],
        footer: ['Monthly total', '$22.98'],
      },
      {
        id: 'extra-cash-flow', title: 'Cash Flow',
        metric: ['Net cash flow', '+$286', 'So far this month'],
        chart: [[49, 68, 57, 71, 42, 30, 65, 76], 'Net cash flow across the last eight days'],
      },
      {
        id: 'extra-shared-tab', title: 'Shared Tab',
        note: ['Sunday brunch', 'Sam covered the check and added the tip.'],
        rows: [['Your share', '$27.50'], ['Status', 'Open']],
      },
      {
        id: 'extra-grocery-spend', title: 'Grocery Spend',
        metric: ['Weekly total', '$64.82', 'Two grocery trips this week'],
        chart: [[32, 61, 49, 70, 59, 74, 53], 'Grocery spend across seven weeks'],
      },
      {
        id: 'extra-receipts', title: 'Receipts',
        rows: [['Bookshop', '$18.95'], ['Hardware', '$12.61'], ['Cafe', '$6.40']],
        footer: ['This week', '3 receipts'],
      },
      {
        id: 'extra-payday', title: 'Payday',
        metric: ['Days until deposit', '9 days', 'Next direct deposit'],
        footer: ['Friday, Dec 11', 'Checking'],
      },
      {
        id: 'extra-purchase-returns', title: 'Return Windows',
        rows: [['Desk lamp', '4 days'], ['Rain jacket', '11 days'], ['Running shoes', '16 days']],
        footer: ['Next return', 'Desk lamp'],
      },
    ],
  },
  {
    theme: 'travel',
    widgets: [
      {
        id: 'extra-commute', title: 'Commute',
        metric: ['Estimated commute', '28 min', 'Home → Studio · Subway'],
        chart: [[72, 59, 68, 53, 75, 55, 49], 'Seven recent commute times'],
      },
      {
        id: 'extra-parking', title: 'Parking Meter',
        metric: ['Time remaining', '37 min', 'Zone 4212 · Smith Street'],
        progress: [38, 'Parking session elapsed'],
        footer: ['Expires', '4:20 PM'],
      },
      {
        id: 'extra-train-trip', title: 'Train Trip',
        rows: [['Penn Station', '8:48 AM'], ['New Haven', '10:42 AM'], ['Seat', 'Coach 3']],
        footer: ['Track 12', 'On time'],
      },
      {
        id: 'extra-bike-share', title: 'Bike Share',
        metric: ['Available bikes', '6 bikes', 'Dean St & 4th Ave'],
        footer: ['2 e-bikes', '4 open docks'],
      },
      {
        id: 'extra-ev-charge', title: 'Car Charging',
        metric: ['Battery level', '68%', 'Charging at 7.2 kW'],
        progress: [68, 'Car battery charge'],
        footer: ['Target 80%', '22 min left'],
      },
      {
        id: 'extra-flight', title: 'Flight Card',
        note: ['JFK → SEA', 'Boarding starts at 6:35 AM.'],
        rows: [['Gate', 'B31'], ['Seat', '14A']],
      },
      {
        id: 'extra-luggage', title: 'Packing List',
        rows: [['Passport', 'Packed'], ['Headphones', 'Packed'], ['Charger', 'To pack']],
        footer: ['Carry-on', '2 of 3 packed'],
      },
      {
        id: 'extra-fuel', title: 'Fuel Log',
        metric: ['Average fuel economy', '31 mpg', 'Across the last seven fill-ups'],
        chart: [[50, 57, 64, 61, 72, 71, 79], 'Recent fuel economy history'],
      },
      {
        id: 'extra-rideshare', title: 'Pickup ETA',
        metric: ['Time to pickup', '4 min', 'White sedan · East entrance'],
        footer: ['Pickup', '123 Dean St'],
      },
      {
        id: 'extra-overnight-stay', title: 'Hotel Stay',
        note: ['The Harbor House', 'Check in at the front desk after 3 PM.'],
        footer: ['2 nights', 'Dec 11–13'],
      },
    ],
  },
  {
    theme: 'work',
    widgets: [
      {
        id: 'extra-workday', title: 'Workday',
        rows: [['9:00', 'Team standup'], ['11:30', 'Concept review'], ['3:00', 'Desk time']],
        footer: ['Next slot', '11:30 AM'],
      },
      {
        id: 'extra-work-inbox', title: 'Work Inbox',
        metric: ['Unread messages', '12 unread', '4 received this morning'],
        rows: [['Waiting on you', '3'], ['Flagged', '2']],
      },
      {
        id: 'extra-time-sheet', title: 'Time Sheet',
        metric: ['Logged time', '18.5 hr', 'Logged this week'],
        chart: [[52, 74, 58, 78, 34, 18, 4], 'Time recorded by day'],
      },
      {
        id: 'extra-meeting-notes', title: 'Meeting Notes',
        note: ['Concept review', 'Bring the two homepage drafts and confirm the launch date.'],
        footer: ['Saved at 10:12', 'Studio team'],
      },
      {
        id: 'extra-expenses', title: 'Expense Claim',
        rows: [['Train ticket', '$22.00'], ['Team lunch', '$16.80'], ['Print proof', '$8.50']],
        footer: ['Ready to file', '$47.30'],
      },
      {
        id: 'extra-office-attendance', title: 'Office Days',
        rows: [['Monday', 'Home'], ['Wednesday', 'Office'], ['Thursday', 'Office']],
        footer: ['Desk booking', '4B'],
      },
      {
        id: 'extra-break-timer', title: 'Break Timer',
        metric: ['Time until break', '06:20', 'Next desk break'],
        progress: [74, 'Time since last break'],
        footer: ['Up next', 'Stretch & refill'],
      },
      {
        id: 'extra-project-deadline', title: 'Project Deadline',
        metric: ['Days remaining', '3 days', 'Hand off homepage assets'],
        progress: [75, 'Homepage assets completed'],
        footer: ['6 of 8 assets', 'Friday, 5 PM'],
      },
      {
        id: 'extra-workspace', title: 'Room Booking',
        note: ['Cedar Room', 'The small room with the whiteboard is reserved.'],
        rows: [['Time', '2–3 PM'], ['Capacity', '4 seats']],
      },
      {
        id: 'extra-daily-goals', title: 'Daily Goals',
        rows: [['Review mockups', 'Done'], ['Send recap', 'Done'], ['Export assets', 'Open']],
        progress: [67, 'Share of daily goals completed'],
      },
    ],
  },
];
