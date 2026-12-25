-- Optional starter inventory for a JavaScript Easy MCQ interview.
INSERT INTO app_private.question_bank_items
  ("id", "mode", "topic", "difficulty", "format", "content", "options", "correctAnswer", "referenceAnswer", "published", "updatedAt")
VALUES
  ('b10321f3-86c1-49d1-8271-1fd6e0a02301', 'TECHNICAL', 'JavaScript', 'EASY', 'MCQ', 'Which array method adds an item to the end?', '["push","pop","shift","slice"]', '"push"', 'push appends items to the array.', true, now()),
  ('b10321f3-86c1-49d1-8271-1fd6e0a02302', 'TECHNICAL', 'JavaScript', 'EASY', 'MCQ', 'Which keyword declares a block-scoped binding that can be reassigned?', '["let","const","var","return"]', '"let"', 'let declares a block-scoped, reassignable binding.', true, now()),
  ('b10321f3-86c1-49d1-8271-1fd6e0a02303', 'TECHNICAL', 'JavaScript', 'EASY', 'MCQ', 'Which method parses a JSON string?', '["JSON.parse","JSON.stringify","Object.keys","String.raw"]', '"JSON.parse"', 'JSON.parse returns the JavaScript value represented by JSON text.', true, now()),
  ('b10321f3-86c1-49d1-8271-1fd6e0a02304', 'TECHNICAL', 'JavaScript', 'EASY', 'MCQ', 'Which operator compares values without type coercion?', '["===","==","=","=>"]', '"==="', 'Strict equality avoids type coercion.', true, now()),
  ('b10321f3-86c1-49d1-8271-1fd6e0a02305', 'TECHNICAL', 'JavaScript', 'EASY', 'MCQ', 'Which array method creates a new array by transforming every element?', '["map","find","some","push"]', '"map"', 'map returns an array containing each callback result.', true, now())
ON CONFLICT ("id") DO NOTHING;
