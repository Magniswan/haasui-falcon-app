const listeners = {};
let nextToken = 1;

export const MyModule = {
  getVersion() { return '1.0.0-template'; },
  async doWork(input) { return { success: true, output: `echo:${input} from native` }; },
  async doStream(input) {
    for (let index = 0; index < 5; index += 1) {
      Object.values(listeners).filter(item => item.topic === 'stream')
        .forEach(item => item.callback(`chunk ${index} of "${input}"`));
    }
    return true;
  },
  on(topic, callback) {
    const token = nextToken++;
    listeners[token] = { topic, callback };
    return token;
  },
  off(topicOrToken, callback) {
    Object.keys(listeners).forEach(token => {
      const item = listeners[token];
      if (topicOrToken == null || Number(topicOrToken) === Number(token)
          || (item.topic === topicOrToken && (!callback || item.callback === callback))) delete listeners[token];
    });
  },
};
