import type { EpisodeSplitBeat, EpisodeSplitEpisode } from '../types/nodeTypes';

type ParsedEpisodeDocument = {
  declaredEpisodes: number | null;
  episodes: EpisodeSplitEpisode[];
};

const normalizeText = (text: string) => text.replace(/\r\n/g, '\n').trim();

const formatBeatText = (beat: Omit<EpisodeSplitBeat, 'text'>) =>
  `### Beat ${beat.beatNumber}：${beat.title}\n\n${beat.content}`.trim();

export const formatEpisodeText = (episode: Omit<EpisodeSplitEpisode, 'text'>) => {
  const beatTexts = episode.beats.map((beat) => formatBeatText(beat)).join('\n\n');
  return `## 第${episode.episodeNumber}集 · ${episode.title}\n\n【剧情概要】${episode.summary}\n\n${beatTexts}`.trim();
};

export const parseEpisodeDocument = (text: string): ParsedEpisodeDocument => {
  const normalized = normalizeText(text);
  if (!normalized) {
    return { declaredEpisodes: null, episodes: [] };
  }

  const declaredMatch = normalized.match(/<!--\s*EPISODES:\s*(\d+)\s*-->/i);
  const declaredEpisodes = declaredMatch ? Number(declaredMatch[1]) : null;
  const headingMatches = [...normalized.matchAll(/^##\s*第\s*(\d+)\s*集\s*[·\-]\s*(.+)$/gm)];

  if (headingMatches.length === 0) {
    return { declaredEpisodes, episodes: [] };
  }

  const episodes: EpisodeSplitEpisode[] = [];

  for (let index = 0; index < headingMatches.length; index += 1) {
    const match = headingMatches[index];
    const episodeNumber = Number(match[1]);
    const title = (match[2] || '').trim();
    const start = match.index ?? 0;
    const end =
      index + 1 < headingMatches.length ? (headingMatches[index + 1].index ?? normalized.length) : normalized.length;
    const block = normalized
      .slice(start, end)
      .replace(/\n?===+\s*$/g, '')
      .trim();

    const summaryMatch = block.match(/【剧情概要】\s*([\s\S]*?)(?=\n###\s*Beat\s*\d+\s*[：:]|$)/i);
    const summary = summaryMatch ? summaryMatch[1].trim() : '';
    const beatMatches = [...block.matchAll(/^###\s*Beat\s*(\d+)\s*[：:]\s*(.+)$/gim)];
    const beats: EpisodeSplitBeat[] = [];

    for (let beatIndex = 0; beatIndex < beatMatches.length; beatIndex += 1) {
      const beatMatch = beatMatches[beatIndex];
      const beatStart = beatMatch.index ?? 0;
      const beatEnd =
        beatIndex + 1 < beatMatches.length ? (beatMatches[beatIndex + 1].index ?? block.length) : block.length;
      const beatChunk = block.slice(beatStart, beatEnd).trim();
      const content = beatChunk.replace(/^###\s*Beat\s*\d+\s*[：:].*$/im, '').trim();
      const beat = {
        beatNumber: Number(beatMatch[1]),
        title: (beatMatch[2] || '').trim(),
        content,
      };

      beats.push({
        ...beat,
        text: formatBeatText(beat),
      });
    }

    const episode = {
      episodeNumber,
      title,
      summary,
      beats,
    };

    episodes.push({
      ...episode,
      text: formatEpisodeText(episode),
    });
  }

  return { declaredEpisodes, episodes };
};
