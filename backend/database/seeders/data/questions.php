<?php

// [exam, type, subject, topic, difficulty, question, options, correct, explanation]
// Choice questions list options in A, B, C, D order. Written for AB Study Hub.
$ar = ['Both A and R are true, and R explains A', 'Both A and R are true, but R does not explain A', 'A is true but R is false', 'A is false but R is true'];

return [
    // Quantitative aptitude
    ['SSC', 'single', 'Quantitative Aptitude', 'Percentage', 'easy', 'If 35% of a number is 84, what is the number?', ['220', '240', '260', '280'], 'B', '84 ÷ 0.35 = 240.'],
    ['SSC', 'single', 'Quantitative Aptitude', 'Profit and Loss', 'easy', 'An item bought for ₹480 is sold for ₹552. What is the profit percentage?', ['12%', '15%', '18%', '20%'], 'B', 'Profit = ₹72. 72 ÷ 480 × 100 = 15%.'],
    ['SSC', 'single', 'Quantitative Aptitude', 'Time and Work', 'medium', 'A can finish a job in 12 days and B in 18 days. Working together, how long will they take?', ['6 days', '7.2 days', '7.5 days', '8 days'], 'B', 'Together they do 1/12 + 1/18 = 5/36 of the job per day, so 36/5 = 7.2 days.'],
    ['SSC', 'single', 'Quantitative Aptitude', 'Speed and Distance', 'medium', 'A train 180 m long crosses a pole in 9 seconds. What is its speed?', ['60 km/h', '64 km/h', '72 km/h', '80 km/h'], 'C', '180 ÷ 9 = 20 m/s. 20 × 18/5 = 72 km/h.'],
    ['SSC', 'numerical', 'Quantitative Aptitude', 'Simple Interest', 'easy', 'Find the simple interest (in ₹) on ₹5,000 at 8% per year for 3 years.', null, '1200', '5000 × 8 × 3 ÷ 100 = 1200.'],
    ['SSC', 'numerical', 'Quantitative Aptitude', 'Average', 'medium', 'The average of five numbers is 26. When one number is removed, the average of the rest is 24. Which number was removed?', null, '34', '5 × 26 − 4 × 24 = 130 − 96 = 34.'],
    ['SSC', 'single', 'Quantitative Aptitude', 'Ratio', 'easy', '₹720 is divided between Aman and Simran in the ratio 5 : 4. How much does Simran get?', ['₹280', '₹300', '₹320', '₹400'], 'C', '720 × 4/9 = 320.'],
    ['SSC', 'multiple', 'Quantitative Aptitude', 'Number System', 'medium', 'Which of these numbers are divisible by 9?', ['4,527', '3,816', '5,234', '7,218'], 'A,B,D', 'Digit sums: 18, 18, 14 and 18. Only 14 is not a multiple of 9.'],
    ['SSC', 'single', 'Quantitative Aptitude', 'Percentage', 'medium', 'A price rises by 20% and then falls by 20%. What is the net change?', ['No change', '2% decrease', '4% decrease', '4% increase'], 'C', '1.2 × 0.8 = 0.96, a 4% decrease.'],
    ['SSC', 'single', 'Quantitative Aptitude', 'Geometry', 'medium', 'The sides of a right triangle around the right angle are 9 cm and 12 cm. How long is the hypotenuse?', ['13 cm', '15 cm', '17 cm', '21 cm'], 'B', '√(81 + 144) = √225 = 15.'],
    // Reasoning
    ['Banking', 'single', 'Reasoning', 'Number Series', 'easy', 'Find the next number: 3, 6, 12, 24, …', ['36', '42', '48', '54'], 'C', 'Each term doubles.'],
    ['Banking', 'single', 'Reasoning', 'Number Series', 'medium', 'Find the next number: 2, 5, 10, 17, 26, …', ['35', '36', '37', '38'], 'C', 'The differences are 3, 5, 7, 9, 11. So 26 + 11 = 37.'],
    ['Banking', 'single', 'Reasoning', 'Coding-Decoding', 'easy', 'If CAT is written as DBU, how is DOG written?', ['EPH', 'EPG', 'FPH', 'CNF'], 'A', 'Each letter moves one step forward: D→E, O→P, G→H.'],
    ['Banking', 'single', 'Reasoning', 'Blood Relations', 'medium', 'Pointing to a man, Neha says, “He is the only son of my father’s father.” How is the man related to Neha?', ['Brother', 'Uncle', 'Father', 'Grandfather'], 'C', 'The only son of her paternal grandfather is her father.'],
    ['Banking', 'single', 'Reasoning', 'Directions', 'medium', 'Ravi walks 4 km north, turns right and walks 3 km. How far is he from the start?', ['1 km', '5 km', '6 km', '7 km'], 'B', 'The two legs are at right angles: √(16 + 9) = 5.'],
    ['Banking', 'single', 'Reasoning', 'Syllogism', 'medium', 'Statements: All pens are books. All books are tables. Which conclusion must be true?', ['All tables are pens', 'All pens are tables', 'No pen is a table', 'All books are pens'], 'B', 'Pens lie inside books, which lie inside tables.'],
    ['Banking', 'numerical', 'Reasoning', 'Clock', 'hard', 'What is the smaller angle (in degrees) between the hands of a clock at 3:30?', null, '75', 'Minute hand: 180°. Hour hand: 3.5 × 30 = 105°. Difference: 75°.'],
    ['Banking', 'fill', 'Banking Awareness', 'Abbreviations', 'easy', 'In digital payments, UPI stands for Unified Payments ________.', null, 'interface', 'UPI is the Unified Payments Interface, run by NPCI.'],
    // English
    ['SSC', 'single', 'English', 'Grammar', 'easy', 'Choose the correct sentence.', ['Each of the boys have a bag.', 'Each of the boys has a bag.', 'Each of the boy has a bag.', 'Each of the boys are having a bag.'], 'B', '“Each” takes a singular verb, and “of” is followed by a plural noun.'],
    ['SSC', 'single', 'English', 'Synonyms', 'easy', 'Which word is closest in meaning to “abundant”?', ['Scarce', 'Plentiful', 'Fragile', 'Ancient'], 'B', 'Abundant means available in large quantities.'],
    ['SSC', 'fill', 'English', 'Prepositions', 'easy', 'Fill in the blank: She has been working here ______ 2019.', null, 'since', '“Since” marks a starting point; “for” is used with a length of time.'],
    ['SSC', 'single', 'English', 'Antonyms', 'easy', 'Which word is opposite in meaning to “expand”?', ['Extend', 'Contract', 'Enlarge', 'Stretch'], 'B', 'To contract is to become smaller.'],
    // Polity, history, geography
    ['UPSC', 'single', 'Indian Polity', 'Constitution', 'easy', 'On which date did the Constitution of India come into force?', ['15 August 1947', '26 November 1949', '26 January 1950', '26 January 1952'], 'C', 'It was adopted on 26 November 1949 and came into force on 26 January 1950.'],
    ['UPSC', 'single', 'Indian Polity', 'Fundamental Rights', 'medium', 'Which Article of the Constitution abolishes untouchability?', ['Article 14', 'Article 17', 'Article 19', 'Article 21'], 'B', 'Article 17 abolishes untouchability and forbids its practice in any form.'],
    ['UPSC', 'assertion', 'Indian Polity', 'Parliament', 'medium', "Assertion (A): The Rajya Sabha is a permanent House.\nReason (R): One-third of its members retire every second year.", $ar, 'A', 'The Rajya Sabha is never dissolved; continuity comes from one-third of members retiring every two years.'],
    ['UPSC', 'match', 'Indian Polity', 'Schedules', 'hard', "Match the Schedule with its subject:\n1. Seventh Schedule\n2. Eighth Schedule\n3. Tenth Schedule\n\np. Anti-defection\nq. Languages\nr. Union, State and Concurrent Lists", ['1-r, 2-q, 3-p', '1-q, 2-r, 3-p', '1-p, 2-q, 3-r', '1-r, 2-p, 3-q'], 'A', 'Seventh: the three lists. Eighth: languages. Tenth: anti-defection.'],
    ['UPSC', 'true_false', 'Indian Polity', 'Parliament', 'easy', 'A Money Bill can be introduced only in the Lok Sabha.', ['True', 'False'], 'A', 'Article 109 says a Money Bill shall not be introduced in the Rajya Sabha.'],
    ['UPSC', 'single', 'History', 'Freedom Struggle', 'medium', 'In which year did the Jallianwala Bagh massacre take place?', ['1915', '1917', '1919', '1922'], 'C', 'It took place in Amritsar on 13 April 1919.'],
    ['UPSC', 'single', 'Geography', 'Rivers', 'easy', 'The Bhakra Dam is built on which river?', ['Beas', 'Ravi', 'Sutlej', 'Chenab'], 'C', 'Bhakra Dam is on the Sutlej in Himachal Pradesh, close to the Punjab border.'],
    // Punjab
    ['Punjab Exams', 'single', 'Punjab GK', 'Geography', 'easy', 'The name “Punjab” means the land of how many rivers?', ['Three', 'Four', 'Five', 'Seven'], 'C', '“Panj” is five and “ab” is water.'],
    ['Punjab Exams', 'single', 'Punjab GK', 'History', 'medium', 'Who founded the city of Amritsar?', ['Guru Nanak Dev Ji', 'Guru Ram Das Ji', 'Guru Arjan Dev Ji', 'Guru Gobind Singh Ji'], 'B', 'Guru Ram Das Ji, the fourth Sikh Guru, founded the city.'],
    ['Punjab Exams', 'single', 'Punjab GK', 'History', 'medium', 'Where was the Khalsa founded in 1699?', ['Amritsar', 'Anandpur Sahib', 'Tarn Taran', 'Kartarpur'], 'B', 'Guru Gobind Singh Ji founded the Khalsa at Anandpur Sahib on Vaisakhi, 1699.'],
    ['Punjab Exams', 'fill', 'Punjab GK', 'Language', 'easy', 'In Indian Punjab, the Punjabi language is written in the ________ script.', null, 'gurmukhi', 'Gurmukhi was standardised by Guru Angad Dev Ji.'],
    // Science
    ['JEE', 'single', 'Physics', 'Laws of Motion', 'easy', 'A force of 20 N acts on a 4 kg body. What is its acceleration?', ['$4\ m/s^2$', '$5\ m/s^2$', '$8\ m/s^2$', '$80\ m/s^2$'], 'B', '$a = F/m = 20/4 = 5\ m/s^2$.'],
    ['JEE', 'numerical', 'Physics', 'Work and Energy', 'medium', 'Find the kinetic energy (in joules) of a 2 kg body moving at 6 m/s.', null, '36', '$\frac{1}{2}mv^2 = \frac{1}{2} \times 2 \times 36 = 36$ J.'],
    ['JEE', 'multiple', 'Physics', 'Vectors', 'medium', 'Which of these are vector quantities?', ['Velocity', 'Speed', 'Momentum', 'Temperature'], 'A,C', 'Velocity and momentum have a direction; speed and temperature do not.'],
    ['JEE', 'single', 'Mathematics', 'Quadratic Equations', 'medium', 'What is the sum of the roots of $2x^2 - 7x + 3 = 0$?', ['$\frac{3}{2}$', '$\frac{7}{2}$', '$-\frac{7}{2}$', '$7$'], 'B', 'Sum of roots $= -\frac{b}{a} = \frac{7}{2}$.'],
    ['JEE', 'numerical', 'Mathematics', 'Differentiation', 'medium', 'If $f(x) = x^3 - 4x$, what is $f\'(2)$?', null, '8', '$f\'(x) = 3x^2 - 4$, so $f\'(2) = 12 - 4 = 8$.'],
    ['NEET', 'single', 'Biology', 'Cell', 'easy', 'Which cell organelle is the main site of ATP production in aerobic respiration?', ['Ribosome', 'Golgi apparatus', 'Mitochondrion', 'Lysosome'], 'C', 'The Krebs cycle and electron transport chain take place in mitochondria.'],
    ['NEET', 'single', 'Biology', 'Genetics', 'medium', 'Crossing two heterozygous tall pea plants (Tt × Tt) gives tall and dwarf plants in what ratio?', ['1 : 1', '2 : 1', '3 : 1', '9 : 7'], 'C', 'Genotypes are 1 TT : 2 Tt : 1 tt, so three tall for every dwarf.'],
    ['NEET', 'assertion', 'Biology', 'Human Physiology', 'medium', "Assertion (A): Mature human red blood cells have no nucleus.\nReason (R): This leaves more room for haemoglobin.", $ar, 'A', 'Losing the nucleus makes space for haemoglobin and so for carrying oxygen.'],
    ['NEET', 'fill', 'Chemistry', 'Atomic Structure', 'easy', 'The number of protons in an atom is called its atomic ________.', null, 'number', 'Atomic number = number of protons.'],
    ['NEET', 'true_false', 'Chemistry', 'Acids and Bases', 'easy', 'At 25 °C, a solution with pH 3 is more acidic than one with pH 5.', ['True', 'False'], 'A', 'Lower pH means a higher concentration of hydrogen ions.'],
];
