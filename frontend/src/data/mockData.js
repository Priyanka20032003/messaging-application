
export const initialUsers = [
  {
    id: 1,
    name: "Rahul",
    email: "rahul@gmail.com",
    online: true,
    avatar: "R",
  },
  {
    id: 2,
    name: "Priya",
    email: "priya@gmail.com",
    online: true,
    avatar: "P",
  },
  {
    id: 3,
    name: "Arun",
    email: "arun@gmail.com",
    online: false,
    avatar: "A",
  },
  {
    id: 4,
    name: "Sneha",
    email: "sneha@gmail.com",
    online: true,
    avatar: "S",
  },
];

export const initialMessages = {
  2: [
    {
      id: 101,
      senderId: 2,
      text: "Hi! How are you?",
      time: "09:30 AM",
    },
    {
      id: 102,
      senderId: 1,
      text: "I am good. How about you?",
      time: "09:32 AM",
    },
    {
      id: 103,
      senderId: 2,
      text: "Doing great! Working on the messenger project?",
      time: "09:33 AM",
    },
  ],
  3: [
    {
      id: 104,
      senderId: 3,
      text: "Hello! Are you available?",
      time: "Yesterday",
    },
  ],
  4: [
    {
      id: 105,
      senderId: 4,
      text: "Let's discuss the project.",
      time: "Yesterday",
    },
  ],
};
